import { useEffect, useCallback, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Zap, X, Terminal, Clock, Edit3 } from 'lucide-react';
import type { PermissionRequest } from '@/types/cli';

interface PermissionDialogProps {
  permission: PermissionRequest | null;
  onAllow: () => void;
  onAllowSession: () => void;
  onDeny: () => void;
  onCancel: () => void;
  onEdit: (input: string) => void;
}

/**
 * Permission dialog shown when Copilot requests to execute commands or access files
 * Supports keyboard shortcuts: Y for Allow Once, A for Allow Session, N for Deny, E for Edit, Escape for Cancel
 */
export default function PermissionDialog({
  permission,
  onAllow,
  onAllowSession,
  onDeny,
  onCancel,
  onEdit,
}: PermissionDialogProps) {
  const [showEditInput, setShowEditInput] = useState(false);
  const [editValue, setEditValue] = useState('');

  // Reset edit state when permission changes
  useEffect(() => {
    setShowEditInput(false);
    setEditValue('');
  }, [permission?.id]);

  // Keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!permission) return;
    
    // Don't handle shortcuts when editing
    if (showEditInput) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowEditInput(false);
        setEditValue('');
      }
      return;
    }

    const lowerKey = e.key.toLowerCase();
    switch (lowerKey) {
      case 'y':
        e.preventDefault();
        onAllow();
        break;
      case 'a':
        e.preventDefault();
        onAllowSession();
        break;
      case 'n':
        e.preventDefault();
        onDeny();
        break;
      case 'e':
        e.preventDefault();
        setShowEditInput(true);
        setEditValue(permission.command || '');
        break;
    }
    
    // Handle Escape separately (not lowercased)
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }
  }, [permission, showEditInput, onAllow, onAllowSession, onDeny, onCancel]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleEditSubmit = () => {
    if (editValue.trim()) {
      onEdit(editValue.trim());
    }
    setShowEditInput(false);
    setEditValue('');
  };

  if (!permission) return null;

  // Get icon and color based on permission type
  const getPermissionStyle = () => {
    switch (permission.type) {
      case 'shell_command':
        return {
          icon: <Terminal className="w-8 h-8" />,
          color: 'from-amber-500 to-amber-700',
          borderColor: 'border-amber-500/50',
          label: 'Run Command',
          actionVerb: 'execute this command',
        };
      case 'file_read':
        return {
          icon: <span className="text-3xl">📖</span>,
          color: 'from-blue-500 to-blue-700',
          borderColor: 'border-blue-500/50',
          label: 'Read File',
          actionVerb: 'read this file',
        };
      case 'file_write':
        return {
          icon: <span className="text-3xl">📝</span>,
          color: 'from-orange-500 to-orange-700',
          borderColor: 'border-orange-500/50',
          label: 'Write File',
          actionVerb: 'write to this file',
        };
      case 'mcp_tool':
        return {
          icon: <span className="text-3xl">🔧</span>,
          color: 'from-purple-500 to-purple-700',
          borderColor: 'border-purple-500/50',
          label: 'Use Tool',
          actionVerb: 'use this tool',
        };
      default:
        return {
          icon: <span className="text-3xl">❓</span>,
          color: 'from-gray-500 to-gray-700',
          borderColor: 'border-gray-500/50',
          label: 'Permission',
          actionVerb: 'perform this action',
        };
    }
  };

  const style = getPermissionStyle();

  // Determine what content to show (command, path, or tool)
  const getPermissionContent = () => {
    if (permission.command) {
      return {
        label: 'Command to execute:',
        content: `$ ${permission.command}`,
        colorClass: 'text-green-400',
      };
    }
    if (permission.path) {
      return {
        label: 'File path:',
        content: permission.path,
        colorClass: 'text-blue-400',
      };
    }
    if (permission.toolName) {
      return {
        label: 'Tool:',
        content: permission.toolName,
        colorClass: 'text-purple-400',
      };
    }
    return null;
  };

  const permissionContent = getPermissionContent();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        onClick={onCancel}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fantasy-panel max-w-lg w-full max-h-[90vh] flex flex-col p-6 relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={onCancel}
            className="absolute top-4 right-4 text-parchment-500 hover:text-parchment-300 transition-colors z-10"
            title="Cancel (Esc)"
          >
            <X size={20} />
          </button>

          {/* Header Section - Fixed at top */}
          <div className="flex-shrink-0">
            {/* Permission type icon */}
            <div className="flex justify-center mb-4">
              <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${style.color} flex items-center justify-center text-white animate-pulse-glow`}>
                {style.icon}
              </div>
            </div>

            {/* Title */}
            <h2 className="font-medieval text-2xl text-arcane-400 text-center mb-2">
              ⚔️ Permission Requested
            </h2>

            {/* Permission type label */}
            <p className="text-parchment-400 text-center text-sm mb-2">
              {style.label}
            </p>

            {/* Clear description of what's being requested */}
            <p className="text-parchment-200 text-center leading-relaxed mb-4">
              Copilot wants to <strong className="text-arcane-300">{style.actionVerb}</strong>:
            </p>
          </div>

          {/* Scrollable Content Area */}
          <div className="flex-1 overflow-y-auto min-h-0">
            {/* Description (if different from action) */}
            {permission.description && !permissionContent && (
              <p className="text-parchment-300 text-center leading-relaxed mb-4 italic">
                {permission.description}
              </p>
            )}

            {/* Command/Path/Tool preview */}
            {permissionContent && (
              <div className="mb-2 bg-obsidian-900 rounded-lg border border-obsidian-600 overflow-hidden">
                <div className="px-3 py-1 bg-obsidian-800 border-b border-obsidian-600 text-xs text-parchment-500">
                  {permissionContent.label}
                </div>
                <pre className={`p-3 text-sm ${permissionContent.colorClass} font-mono overflow-x-auto whitespace-pre-wrap break-all`}>
                  {permissionContent.content}
                </pre>
              </div>
            )}
          </div>

          {/* Footer Section - Fixed at bottom */}
          <div className="flex-shrink-0 mt-4">
            {/* Edit input area (shown when user wants to type something different) */}
            {showEditInput && (
              <div className="mb-6">
                <label className="block text-parchment-400 text-sm mb-2">
                  Type an alternative command or response:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleEditSubmit();
                      }
                    }}
                    autoFocus
                    className="flex-1 px-3 py-2 bg-obsidian-900 border border-obsidian-600 rounded-lg text-parchment-200 font-mono text-sm focus:outline-none focus:border-arcane-500"
                    placeholder="Enter your alternative..."
                  />
                  <button
                    onClick={handleEditSubmit}
                    className="fantasy-button-arcane px-4"
                    disabled={!editValue.trim()}
                  >
                    Submit
                  </button>
                </div>
                <p className="text-xs text-parchment-600 mt-2">
                  Press Enter to submit or Escape to cancel editing
                </p>
              </div>
            )}

            {/* Action buttons */}
            {!showEditInput && (
              <>
                <div className="flex flex-wrap justify-center gap-2 mb-3">
                  {/* Deny button */}
                  <button
                    onClick={onDeny}
                    className="fantasy-button bg-gradient-to-b from-red-600 to-red-800 border-red-500/50 hover:from-red-500 hover:to-red-700 flex items-center gap-2"
                    title="Press N"
                  >
                    <Shield size={16} />
                    <span>Deny</span>
                    <kbd className="text-xs opacity-60 ml-1">(N)</kbd>
                  </button>
                  
                  {/* Allow Once button */}
                  <button
                    onClick={onAllow}
                    className="fantasy-button-arcane flex items-center gap-2"
                    title="Press Y"
                  >
                    <Zap size={16} />
                    <span>Allow Once</span>
                    <kbd className="text-xs opacity-60 ml-1">(Y)</kbd>
                  </button>

                  {/* Allow for Session button */}
                  <button
                    onClick={onAllowSession}
                    className="fantasy-button bg-gradient-to-b from-emerald-600 to-emerald-800 border-emerald-500/50 hover:from-emerald-500 hover:to-emerald-700 flex items-center gap-2"
                    title="Press A"
                  >
                    <Clock size={16} />
                    <span>Allow Session</span>
                    <kbd className="text-xs opacity-60 ml-1">(A)</kbd>
                  </button>
                </div>

                {/* Secondary actions row */}
                <div className="flex justify-center gap-2">
                  {/* Edit / Type Different */}
                  <button
                    onClick={() => {
                      setShowEditInput(true);
                      setEditValue(permission.command || '');
                    }}
                    className="fantasy-button flex items-center gap-2 text-sm"
                    title="Press E"
                  >
                    <Edit3 size={14} />
                    <span>Type Different</span>
                    <kbd className="text-xs opacity-60 ml-1">(E)</kbd>
                  </button>

                  {/* Cancel button */}
                  <button
                    onClick={onCancel}
                    className="fantasy-button text-sm"
                    title="Press Esc"
                  >
                    Cancel
                    <kbd className="text-xs opacity-60 ml-1">(Esc)</kbd>
                  </button>
                </div>
              </>
            )}

            {/* Keyboard hint */}
            <p className="text-center text-xs text-parchment-600 mt-4">
              Keyboard:{' '}
              <kbd className="px-1 py-0.5 rounded bg-obsidian-700 text-parchment-400">Y</kbd> Allow Once,{' '}
              <kbd className="px-1 py-0.5 rounded bg-obsidian-700 text-parchment-400">A</kbd> Allow Session,{' '}
              <kbd className="px-1 py-0.5 rounded bg-obsidian-700 text-parchment-400">N</kbd> Deny,{' '}
              <kbd className="px-1 py-0.5 rounded bg-obsidian-700 text-parchment-400">E</kbd> Edit,{' '}
              <kbd className="px-1 py-0.5 rounded bg-obsidian-700 text-parchment-400">Esc</kbd> Cancel
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
