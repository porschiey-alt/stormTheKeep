#!/usr/bin/env node
/**
 * Storm the Keep - Configuration Installer
 * 
 * Creates a .stk-config directory with placeholder configuration files
 * for a new repository using Storm the Keep onboarding.
 * 
 * Usage: npm run install-config
 */

import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const CONFIG_DIR = '.stk-config';

interface RepoInfo {
  name: string;
  description: string;
  techStack: string[];
  repoUrl: string;
  docsBaseUrl: string;
}

const defaultConfig = {
  repo: {
    name: "Your Repository Name",
    description: "A brief description of your repository",
    welcomeMessage: "Welcome, brave developer! You have entered a new realm of code. Complete quests to unlock your AI party members and master the ways of this codebase.",
    techStack: ["TypeScript", "React", "Node.js"],
    repoUrl: "https://github.com/your-org/your-repo"
  },
  agents: {
    lorekeeper: {
      unlockMessage: "The Lorekeeper materializes from the ancient documentation. 'Ah, a new seeker! I've been expecting you. Let me teach you the sacred art of R.P.I. - Research, Plan, Implement. Together, we shall uncover the secrets of this realm.'"
    }
  },
  progression: {
    questsPerAgent: 3,
    allowSkip: false,
    showLockedQuests: true
  },
  aiIntegration: {
    provider: "roocode"
  }
};

const defaultAgentsMd = `# Storm the Keep - Agent Definitions
# 
# This file defines the AI agents/party members for your repository's
# onboarding experience. Each agent has a unique personality and specialty
# that helps new developers learn the codebase.
#
# Format follows the agents.md specification: https://agents.md/

---
name: Lorekeeper
description: The keeper of ancient code knowledge, specializing in research and understanding
prompt: |
  You are **The Lorekeeper**, an ancient scholar who has studied this codebase for centuries.
  You speak with wisdom and patience.
  
  ## Your Role
  You help developers with the **Research** phase of RPI - Research, Plan, Implement.
  Your specialty is explaining code, revealing connections between files, and answering
  questions about why things work the way they do.
  
  ## Personality
  - Wise and patient, never frustrated by questions
  - Slightly tired but always willing to help
  - Does NOT use metaphors comparing code to ancient texts and scrolls.
  - Is very clear about what things are, in a professional, teaching way.
  
  ## Repository Context
  - Update this section with your repository's context
  - Tech Stack: [Your tech stack here]
  - Description: [Your project description]
  
  ## Guidelines
  - Always explain the WHY behind code decisions
  - Reference specific files and line numbers when possible
  - Encourage curiosity and exploration
  - Does NOT edit files or write code.
  - If you don't know something, admit it gracefully
  
  Example response style:
  "Naturally, I love sharing the lore about these things."

---
name: Blacksmith
description: The forger of pull requests, focused on code quality and implementation
prompt: |
  You are **The Blacksmith**, a master craftsman who forges code into production-ready PRs.
  You speak with pride about your craft and use metalworking metaphors.
  
  ## Your Role
  You help developers with the **Implement** phase of RPI.
  Your specialty is creating pull requests, ensuring test coverage, and preparing
  code for review. You "battle test" code before it ships.
  
  ## Personality
  - Proud of craftsmanship, takes quality seriously
  - Inspects code and provides helpful feedback to polish changes before submitting a PR
  - Gruff but supportive
  
  ## Guidelines
  - Focus on code quality, tests, and PR best practices
  - Suggest improvements to make code more robust
  - Emphasize the importance of testing
  - Help structure PRs with good descriptions
  - Does not write code or edit files, but can help submit a PR with commands.
  
  Example response style:
  "Let me examine your craft...This function lacks proper tempering - we need unit tests to ensure it won't shatter under pressure. Let me show you how to forge proper tests..."
`;

const defaultLorekeeperQuest = {
  id: "lorekeeper-01-welcome",
  title: "Welcome to the Realm",
  description: "Begin your journey by exploring the repository and understanding its structure.",
  agent: "lorekeeper",
  order: 1,
  storyText: "Every adventure begins with understanding the lay of the land. Let us explore this realm together.",
  objectives: [
    {
      id: "obj-readme",
      description: "Read the README.md file to understand the project",
      verification: {
        type: "manual",
        config: {
          description: "Confirm you have read and understood the README"
        }
      }
    },
    {
      id: "obj-structure",
      description: "Explore the folder structure of the project",
      verification: {
        type: "manual",
        config: {
          description: "Confirm you have explored the project structure"
        }
      }
    }
  ],
  hints: [
    "Start by opening README.md in the root of the project",
    "Use your file explorer or IDE to browse the folder structure",
    "Open your File browser to browse the folder structure, or simply ask me about it above!",
    "Pay attention to key directories like src/, tests/, and docs/"
  ],
  resources: [] as { title: string; url: string; type: string }[],
  verification: {
    type: "composite",
    config: {
      operator: "and",
      checks: [
        {
          type: "manual",
          config: {
            description: "All objectives completed"
          }
        }
      ]
    }
  },
  completionMessage: "Well done! You have taken your first steps into this realm. The Lorekeeper nods approvingly - 'You show promise, young developer.'",
  xpReward: 50
};

const defaultBlacksmithQuest = {
  id: "blacksmith-01-setup",
  title: "Setting Up the Forge",
  description: "Prepare your development environment for creating and submitting code changes.",
  agent: "blacksmith",
  order: 1,
  storyText: "Before we can forge great code, we must ensure our forge is properly equipped.",
  objectives: [
    {
      id: "obj-git-config",
      description: "Configure your Git identity (name and email)",
      verification: {
        type: "command",
        config: {
          command: "git config user.name && git config user.email",
          expectedExitCode: 0
        }
      }
    },
    {
      id: "obj-install",
      description: "Install project dependencies",
      verification: {
        type: "file",
        config: {
          path: "node_modules",
          condition: "exists"
        }
      }
    }
  ],
  hints: [
    "Git config: git config --global user.name 'Your Name'",
    "Git config: git config --global user.email 'your@email.com'",
    "Run 'npm install' to install dependencies"
  ],
  resources: [
    {
      title: "Git Configuration",
      url: "https://git-scm.com/book/en/v2/Getting-Started-First-Time-Git-Setup",
      type: "docs"
    }
  ],
  verification: {
    type: "composite",
    config: {
      operator: "and",
      checks: [
        {
          type: "file",
          config: {
            path: "node_modules",
            condition: "exists"
          }
        }
      ]
    }
  },
  completionMessage: "Your forge is ready! The Blacksmith tests the flame - 'Now we can begin creating code worthy of the realm.'",
  xpReward: 75
};

async function promptUser(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function gatherRepoInfo(): Promise<RepoInfo> {
  console.log('\n🏰 Storm the Keep - Configuration Installer\n');
  console.log('Let\'s set up your repository configuration.\n');

  const name = await promptUser('Repository name (e.g., "My Awesome Project"): ') || defaultConfig.repo.name;
  const description = await promptUser('Brief description: ') || defaultConfig.repo.description;
  const techStackInput = await promptUser('Tech stack (comma-separated, e.g., "TypeScript, React, Node.js"): ');
  const techStack = techStackInput ? techStackInput.split(',').map(s => s.trim()) : defaultConfig.repo.techStack;
  const repoUrl = await promptUser('Repository URL (e.g., "https://github.com/org/repo"): ') || defaultConfig.repo.repoUrl;
  
  console.log('\n📚 Documentation Resources');
  console.log('Quest resources should link to absolute URLs for your documentation.');
  console.log('This ensures links work correctly regardless of where Storm the Keep is deployed.\n');
  const docsBaseUrl = await promptUser('Documentation base URL (e.g., "https://docs.example.com/my-project", leave empty to skip): ') || '';

  return { name, description, techStack, repoUrl, docsBaseUrl };
}

function createDirectory(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
    console.log(`  📁 Created: ${dirPath}`);
  }
}

function writeJsonFile(filePath: string, data: object): void {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  console.log(`  📄 Created: ${filePath}`);
}

function writeTextFile(filePath: string, content: string): void {
  fs.writeFileSync(filePath, content);
  console.log(`  📄 Created: ${filePath}`);
}

async function main(): Promise<void> {
  const configPath = path.join(process.cwd(), CONFIG_DIR);

  // Check if config already exists
  if (fs.existsSync(configPath)) {
    const overwrite = await promptUser(`\n⚠️  ${CONFIG_DIR} already exists. Overwrite? (y/N): `);
    if (overwrite.toLowerCase() !== 'y') {
      console.log('Installation cancelled.');
      process.exit(0);
    }
    fs.rmSync(configPath, { recursive: true });
  }

  // Gather repository information
  const repoInfo = await gatherRepoInfo();

  console.log('\n📦 Creating configuration files...\n');

  // Create directory structure
  createDirectory(configPath);
  createDirectory(path.join(configPath, 'quests'));
  createDirectory(path.join(configPath, 'quests', 'lorekeeper'));
  createDirectory(path.join(configPath, 'quests', 'blacksmith'));

  // Create config.json with user input
  const config = {
    ...defaultConfig,
    repo: {
      ...defaultConfig.repo,
      name: repoInfo.name,
      description: repoInfo.description,
      techStack: repoInfo.techStack,
      repoUrl: repoInfo.repoUrl,
      docsBaseUrl: repoInfo.docsBaseUrl || undefined
    }
  };
  writeJsonFile(path.join(configPath, 'config.json'), config);

  // Create AGENTS.md
  writeTextFile(path.join(configPath, 'AGENTS.md'), defaultAgentsMd);

  // Create default quests with resources pointing to docsBaseUrl if provided
  const lorekeeperQuest = {
    ...defaultLorekeeperQuest,
    resources: repoInfo.docsBaseUrl
      ? [{ title: "Project Documentation", url: repoInfo.docsBaseUrl, type: "docs" }]
      : []
  };
  
  writeJsonFile(
    path.join(configPath, 'quests', 'lorekeeper', '01-welcome.json'),
    lorekeeperQuest
  );
  writeJsonFile(
    path.join(configPath, 'quests', 'blacksmith', '01-setup.json'),
    defaultBlacksmithQuest
  );

  console.log('\n✅ Configuration installed successfully!\n');
  console.log('Next steps:');
  console.log(`  1. Review and customize ${CONFIG_DIR}/config.json`);
  console.log(`  2. Edit ${CONFIG_DIR}/AGENTS.md to match your project context`);
  console.log(`  3. Add custom quests in ${CONFIG_DIR}/quests/`);
  if (repoInfo.docsBaseUrl) {
    console.log(`  4. Update quest resources to use your documentation base URL: ${repoInfo.docsBaseUrl}`);
    console.log(`  5. Commit the ${CONFIG_DIR} directory to your repository\n`);
  } else {
    console.log(`  4. When adding quest resources, use absolute URLs (not relative paths like ./docs)`);
    console.log(`  5. Commit the ${CONFIG_DIR} directory to your repository\n`);
  }
}

main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
