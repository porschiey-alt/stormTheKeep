import { useEffect, useRef, useCallback, useState } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import '@xterm/xterm/css/xterm.css';
import type { AgentId } from '@/types/agent';
import { markdownToAnsi, containsMarkdown } from '@/utils/markdownToAnsi';

// Agent colors and emojis
const AGENT_THEMES: Record<AgentId, { emoji: string; color: string; name: string }> = {
  lorekeeper: { emoji: '📚', color: '#c9a227', name: 'Lorekeeper' },
  blacksmith: { emoji: '🔨', color: '#b87333', name: 'Blacksmith' },
  boredguy: { emoji: '😴', color: '#7c8798', name: 'Bored Guy' },
  protege: { emoji: '🌟', color: '#f0c674', name: 'Protégé' },
  wizard: { emoji: '🧙', color: '#9b59b6', name: 'Wizard' },
};

// Spinner frames for processing animation
const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

interface TerminalProps {
  activeAgent: AgentId | null;
  messages: Array<{ id: string; type: string; content: string; timestamp: Date }>;
  isConnected: boolean;
  isProcessing: boolean;
  currentThought?: string;
  currentToolCall?: { toolName: string; callId?: string } | null;
  mode: 'pty' | 'acp';
  onInput: (input: string) => void;
  onRawInput?: (data: string) => void;
  onCancel: () => void;
  onResize?: (cols: number, rows: number) => void;
  onPtyOutput?: (callback: (data: string) => void) => () => void;
}

export function Terminal({
  activeAgent,
  messages,
  isConnected,
  isProcessing,
  currentThought = '',
  currentToolCall = null,
  mode = 'acp',
  onInput,
  onRawInput,
  onCancel,
  onResize,
  onPtyOutput,
}: TerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const inputBufferRef = useRef<string>('');
  const historyRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const lastMessageCountRef = useRef<number>(0);
  const [terminalReady, setTerminalReady] = useState(false);
  const spinnerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const wasProcessingRef = useRef<boolean>(false);
  const lastAgentRef = useRef<AgentId | null>(null);
  const hasWrittenInitialPromptRef = useRef<boolean>(false);
  const lastThoughtRef = useRef<string>('');
  const lastToolCallRef = useRef<{ toolName: string; callId?: string } | null>(null);
  const animationAbortRef = useRef<AbortController | null>(null);

  // Initialize terminal
  useEffect(() => {
    if (!terminalRef.current || xtermRef.current) return;

    const term = new XTerm({
      theme: {
        background: '#1a1a1a',
        foreground: '#d4c4a8',
        cursor: '#c9a227',
        cursorAccent: '#1a1a1a',
        selectionBackground: '#4a4a4a',
        black: '#1a1a1a',
        red: '#cc6666',
        green: '#b5bd68',
        yellow: '#f0c674',
        blue: '#81a2be',
        magenta: '#b294bb',
        cyan: '#8abeb7',
        white: '#d4c4a8',
        brightBlack: '#4a4a4a',
        brightRed: '#d54e53',
        brightGreen: '#b9ca4a',
        brightYellow: '#e7c547',
        brightBlue: '#7aa6da',
        brightMagenta: '#c397d8',
        brightCyan: '#70c0ba',
        brightWhite: '#eaeaea',
      },
      fontFamily: '"Fira Code", "Cascadia Code", Menlo, Monaco, monospace',
      fontSize: 14,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 1000,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    term.loadAddon(fitAddon);
    term.loadAddon(webLinksAddon);
    term.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;
    setTerminalReady(true);

    // Handle window resize
    const handleResize = () => {
      fitAddon.fit();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (spinnerIntervalRef.current) {
        clearInterval(spinnerIntervalRef.current);
      }
      term.dispose();
      xtermRef.current = null;
      fitAddonRef.current = null;
      setTerminalReady(false);
    };
  }, []);

  // Write prompt (without leading newline - caller handles positioning)
  const writePromptInline = useCallback(() => {
    const term = xtermRef.current;
    if (!term || !activeAgent) return;

    const agentTheme = AGENT_THEMES[activeAgent];
    term.write(`\x1b[38;2;${hexToRgb(agentTheme.color)}m${agentTheme.emoji} ${agentTheme.name}\x1b[0m > `);
  }, [activeAgent]);

  // Write prompt on a new line
  const writePrompt = useCallback(() => {
    const term = xtermRef.current;
    if (!term || !activeAgent) return;

    term.write('\r\n');
    writePromptInline();
  }, [activeAgent, writePromptInline]);

  // Start spinner animation for processing - shows thoughts as they come in
  const startSpinner = useCallback(() => {
    const term = xtermRef.current;
    if (!term) return;

    // Stop any existing spinner
    if (spinnerIntervalRef.current) {
      clearInterval(spinnerIntervalRef.current);
    }

    let frame = 0;
    
    // Helper to get the status text to display
    // Priority: tool call > thought > "Thinking..."
    const getStatusText = (): string => {
      // If there's an active tool call, show it with lightning bolt
      if (lastToolCallRef.current) {
        return `⚡ ${lastToolCallRef.current.toolName}...`;
      }
      // Otherwise show thought or default
      return (lastThoughtRef.current || 'Thinking...').replace(/[\r\n]+/g, ' ').trim();
    };
    
    // Write initial spinner on new line with status text
    const initialStatus = getStatusText();
    // Truncate long status to fit terminal width (approximate)
    const displayStatus = initialStatus.length > 60
      ? `${initialStatus.slice(0, 56)}…` // Use ellipsis character to indicate truncation
      : initialStatus;
    term.write(`\r\n\x1b[33m${SPINNER_FRAMES[0]} ${displayStatus}\x1b[0m`);

    // Animate spinner with current status
    spinnerIntervalRef.current = setInterval(() => {
      frame = (frame + 1) % SPINNER_FRAMES.length;
      const status = getStatusText();
      const isTruncated = status.length > 60;
      const truncatedStatus = isTruncated
        ? `${status.slice(0, 56)}…` // Use ellipsis to show truncation
        : status;
      // Move to beginning of line, clear it, and rewrite with current status
      term.write(`\r\x1b[K\x1b[33m${SPINNER_FRAMES[frame]} ${truncatedStatus}\x1b[0m`);
    }, 80);
  }, []);

  // Stop spinner animation
  const stopSpinner = useCallback(() => {
    if (spinnerIntervalRef.current) {
      clearInterval(spinnerIntervalRef.current);
      spinnerIntervalRef.current = null;
    }
    
    const term = xtermRef.current;
    if (term) {
      // Clear the spinner line completely
      term.write('\r\x1b[K');
    }
    // Reset thought and tool call refs
    lastThoughtRef.current = '';
    lastToolCallRef.current = null;
  }, []);

  // Write text to terminal (simple, no animation)
  const writeText = useCallback((text: string, color: string) => {
    const term = xtermRef.current;
    if (!term) return;

    // Check if text already contains ANSI codes (from markdown conversion)
    const hasAnsiCodes = /\x1b\[[0-9;]*m/.test(text);

    const colorCode = color === 'white' ? '\x1b[37m' :
                      color === 'cyan' ? '\x1b[36m' :
                      color === 'red' ? '\x1b[31m' :
                      color === 'green' ? '\x1b[32m' :
                      color === 'yellow' ? '\x1b[33m' : '\x1b[37m';

    // Write each line
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      // If text already has ANSI codes, write it directly; otherwise apply color
      if (hasAnsiCodes) {
        term.write(lines[i]);
      } else {
        term.write(colorCode + lines[i] + '\x1b[0m');
      }
      if (i < lines.length - 1) {
        term.write('\r\n');
      }
    }
  }, []);

  // Time to reveal each line of text (ms)
  const LINE_REVEAL_TIME = 150;
  // Time between each character when animating
  const CHAR_DELAY = 5;

  // Animate text output line by line - returns a promise that resolves when complete
  // Supports cancellation via animationAbortRef
  const animateText = useCallback(async (text: string, onComplete?: () => void) => {
    const term = xtermRef.current;
    if (!term) {
      onComplete?.();
      return;
    }

    // Create abort controller for this animation
    const abortController = new AbortController();
    animationAbortRef.current = abortController;

    const lines = text.split('\n');

    for (let i = 0; i < lines.length; i++) {
      // Check if animation was cancelled (agent switched)
      if (abortController.signal.aborted) {
        return;
      }
      
      const line = lines[i];
      const charDelay = Math.min(CHAR_DELAY, LINE_REVEAL_TIME / Math.max(line.length, 1));
      
      // Write each character with delay
      for (let j = 0; j < line.length; j++) {
        // Check if animation was cancelled
        if (abortController.signal.aborted) {
          return;
        }
        term.write(line[j]);
        if (charDelay > 0) {
          await new Promise(resolve => setTimeout(resolve, charDelay));
        }
      }
      
      // Add newline after each line except the last
      if (i < lines.length - 1) {
        term.write('\r\n');
      }
    }
    
    animationAbortRef.current = null;
    onComplete?.();
  }, []);

  // Handle processing state changes - show/hide spinner
  useEffect(() => {
    if (isProcessing && !wasProcessingRef.current) {
      // Started processing - show spinner
      startSpinner();
    } else if (!isProcessing && wasProcessingRef.current) {
      // Stopped processing - hide spinner
      stopSpinner();
    }
    wasProcessingRef.current = isProcessing;
  }, [isProcessing, startSpinner, stopSpinner]);

  // Update thought ref when currentThought changes - the spinner interval reads this
  useEffect(() => {
    if (currentThought) {
      lastThoughtRef.current = currentThought;
    }
  }, [currentThought]);

  // Update tool call ref when currentToolCall changes - the spinner interval reads this
  useEffect(() => {
    lastToolCallRef.current = currentToolCall;
  }, [currentToolCall]);

  // Handle key input
  useEffect(() => {
    if (!terminalReady) return;
    const term = xtermRef.current;
    if (!term) return;

    const handleData = (data: string) => {
      // Block input when not connected
      if (!isConnected) {
        if (data === '\x03') {
          term.write('^C');
        }
        return;
      }

      // PTY MODE: Send all input directly to the PTY
      if (mode === 'pty' && onRawInput) {
        // Send raw input to PTY - it handles everything
        onRawInput(data);
        return;
      }

      // ACP MODE: Handle input locally with buffering
      // Block input when processing (except Ctrl+C to cancel)
      if (isProcessing) {
        if (data === '\x03') {
          onCancel();
          term.write('^C');
        }
        return;
      }

      // Handle Ctrl+C
      if (data === '\x03') {
        inputBufferRef.current = '';
        term.write('^C');
        writePrompt();
        return;
      }

      // Handle Enter
      if (data === '\r') {
        const input = inputBufferRef.current.trim();
        term.write('\r\n');
        
        if (input) {
          // Add to history
          historyRef.current.push(input);
          historyIndexRef.current = historyRef.current.length;
          
          // Send input - don't write prompt here, wait for response
          onInput(input);
        } else {
          writePromptInline();
        }
        
        inputBufferRef.current = '';
        return;
      }

      // Handle Backspace
      if (data === '\x7f') {
        if (inputBufferRef.current.length > 0) {
          inputBufferRef.current = inputBufferRef.current.slice(0, -1);
          term.write('\b \b');
        }
        return;
      }

      // Handle Up Arrow (history)
      if (data === '\x1b[A') {
        if (historyIndexRef.current > 0) {
          historyIndexRef.current--;
          const historyItem = historyRef.current[historyIndexRef.current];
          
          // Clear current input
          term.write('\r\x1b[K');
          writePromptInline();
          term.write(historyItem);
          inputBufferRef.current = historyItem;
        }
        return;
      }

      // Handle Down Arrow (history)
      if (data === '\x1b[B') {
        if (historyIndexRef.current < historyRef.current.length - 1) {
          historyIndexRef.current++;
          const historyItem = historyRef.current[historyIndexRef.current];
          
          // Clear current input
          term.write('\r\x1b[K');
          writePromptInline();
          term.write(historyItem);
          inputBufferRef.current = historyItem;
        } else {
          historyIndexRef.current = historyRef.current.length;
          // Clear current input
          term.write('\r\x1b[K');
          writePromptInline();
          inputBufferRef.current = '';
        }
        return;
      }

      // Ignore other escape sequences
      if (data.startsWith('\x1b')) {
        return;
      }

      // Regular character input
      inputBufferRef.current += data;
      term.write(data);
    };

    const disposable = term.onData(handleData);
    return () => disposable.dispose();
  }, [terminalReady, isConnected, isProcessing, mode, onInput, onRawInput, onCancel, writePrompt, writePromptInline]);

  // PTY MODE: Subscribe to PTY output and write directly to terminal
  useEffect(() => {
    if (!terminalReady || mode !== 'pty' || !onPtyOutput) return;
    
    const term = xtermRef.current;
    if (!term) return;
    
    // Subscribe to PTY output - write raw output directly to xterm
    const unsubscribe = onPtyOutput((data: string) => {
      term.write(data);
    });

    return () => {
      unsubscribe();
    };
  }, [terminalReady, mode, onPtyOutput]);

  // PTY MODE: Handle terminal resize
  useEffect(() => {
    if (!terminalReady || mode !== 'pty' || !onResize) return;
    
    const term = xtermRef.current;
    const fitAddon = fitAddonRef.current;
    if (!term || !fitAddon) return;

    // Send initial size
    onResize(term.cols, term.rows);

    // Send resize on terminal resize
    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
      onResize(term.cols, term.rows);
    });

    if (terminalRef.current) {
      resizeObserver.observe(terminalRef.current);
    }

    return () => resizeObserver.disconnect();
  }, [terminalReady, mode, onResize]);

  // Handle agent change - clear and show welcome with history
  useEffect(() => {
    const term = xtermRef.current;
    if (!term || !activeAgent || !terminalReady) return;
    
    // Only reset when agent actually changes
    if (lastAgentRef.current === activeAgent) return;
    lastAgentRef.current = activeAgent;

    // Cancel any ongoing animations from previous agent
    if (animationAbortRef.current) {
      animationAbortRef.current.abort();
      animationAbortRef.current = null;
    }
    
    // Stop spinner if running
    if (spinnerIntervalRef.current) {
      clearInterval(spinnerIntervalRef.current);
      spinnerIntervalRef.current = null;
    }

    // Clear terminal
    term.clear();
    
    // Show simple welcome
    const agentTheme = AGENT_THEMES[activeAgent];
    term.writeln('');
    if (!isConnected) {
      term.writeln('\x1b[33m⏳ Connecting to server...\x1b[0m');
    } else {
      term.writeln(`\x1b[32m✓ Connected to ${agentTheme.name}\x1b[0m - Type /help for commands`);
    }
    
    // Re-display existing messages for this agent (preserves history when switching)
    for (const msg of messages) {
      switch (msg.type) {
        case 'user':
          // Show user input with prompt
          term.write('\r\n');
          term.write(`\x1b[38;2;${hexToRgb(agentTheme.color)}m${agentTheme.emoji} ${agentTheme.name}\x1b[0m > `);
          term.write(msg.content);
          break;
        case 'agent':
          // Agent response
          term.write('\r\n');
          const formattedContent = containsMarkdown(msg.content)
            ? markdownToAnsi(msg.content)
            : msg.content;
          const lines = formattedContent.split('\n');
          for (let i = 0; i < lines.length; i++) {
            term.write(lines[i]);
            if (i < lines.length - 1) {
              term.write('\r\n');
            }
          }
          break;
        case 'system':
          // System messages in cyan
          term.write('\r\n');
          const formattedSystem = containsMarkdown(msg.content)
            ? markdownToAnsi(msg.content)
            : msg.content;
          term.write(`\x1b[36m${formattedSystem}\x1b[0m`);
          break;
        case 'error':
          // Error messages in red
          term.write('\r\n');
          term.write(`\x1b[31m${msg.content}\x1b[0m`);
          break;
      }
    }
    
    // Update message count to current - we'll only show NEW messages after this
    lastMessageCountRef.current = messages.length;
    
    // Write initial prompt
    term.write('\r\n');
    writePromptInline();
    hasWrittenInitialPromptRef.current = true;
  }, [activeAgent, isConnected, terminalReady, messages.length, writePromptInline]);

  // Update terminal when messages change
  useEffect(() => {
    const term = xtermRef.current;
    if (!term || !terminalReady || !hasWrittenInitialPromptRef.current) return;

    // Only process new messages
    const newMessages = messages.slice(lastMessageCountRef.current);
    if (newMessages.length === 0) return;
    
    lastMessageCountRef.current = messages.length;

    // Process messages sequentially (async for animation)
    const processMessages = async () => {
      for (const msg of newMessages) {
        switch (msg.type) {
          case 'user':
            // User messages are already echoed via input - no need to display again
            break;
          case 'agent':
            // Agent response - clear spinner line, convert markdown, animate response, then prompt
            stopSpinner();
            term.write('\r\n');
            // Convert markdown to ANSI if content contains markdown
            const formattedContent = containsMarkdown(msg.content)
              ? markdownToAnsi(msg.content)
              : msg.content;
            await animateText(formattedContent);
            writePrompt();
            break;
          case 'system':
            // System messages - write on new line, then show prompt again
            // Clear current line first (in case we're on the prompt line)
            term.write('\r\x1b[K');
            // System messages may also contain markdown
            const formattedSystem = containsMarkdown(msg.content)
              ? markdownToAnsi(msg.content)
              : msg.content;
            writeText(formattedSystem, 'cyan');
            writePrompt();
            break;
          case 'error':
            stopSpinner();
            term.write('\r\n');
            writeText(msg.content, 'red');
            writePrompt();
            break;
        }
      }
    };
    
    processMessages();
  }, [messages, terminalReady, stopSpinner, writeText, animateText, writePrompt]);

  // Fit terminal when container size changes
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      fitAddonRef.current?.fit();
    });

    if (terminalRef.current) {
      observer.observe(terminalRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={terminalRef}
      className="w-full h-full min-h-[200px]"
      style={{
        backgroundColor: '#1a1a1a',
        borderRadius: '0.5rem',
        overflow: 'hidden',
        paddingLeft: '8px',
      }}
    />
  );
}

// Helper functions
function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return '255;255;255';
  return `${parseInt(result[1], 16)};${parseInt(result[2], 16)};${parseInt(result[3], 16)}`;
}

export default Terminal;
