# Installation Guide

Storm the Keep can be added to your repository in two ways: as a **git submodule** (recommended) or as a **standalone directory**.

---

## Option 1: Git Submodule (Recommended)

Using a git submodule allows you to receive updates to Storm the Keep automatically while keeping your configuration separate.

### Adding the Submodule

```bash
# Navigate to your repository root
cd your-repo

# Add Storm the Keep as a submodule
git submodule add https://github.com/gaming-microsoft/stormthekeep.git stormthekeep

# Commit the submodule reference
git add .gitmodules stormthekeep
git commit -m "Add Storm the Keep onboarding experience"
```

### Directory Structure After Installation

```
your-repo/
├── .stk-config/            # Your configuration (create this)
│   ├── config.json         # Main configuration file
│   ├── AGENTS.md           # Agent/party member definitions
│   └── quests/             # Quest definitions by agent
│       ├── lorekeeper/
│       ├── blacksmith/
│       └── ...
├── stormthekeep/           # The app (git submodule)
│   ├── src/
│   ├── server/
│   └── ...
└── your other files...
```

### Updating Storm the Keep

To pull the latest updates:

```bash
# Update to the latest version
cd stormthekeep
git pull origin main
cd ..

# Commit the updated reference
git add stormthekeep
git commit -m "Update Storm the Keep to latest version"
```

### Cloning a Repo with Storm the Keep

When others clone your repository, they need to initialize the submodule:

```bash
# Clone with submodules
git clone --recurse-submodules https://github.com/your-org/your-repo.git

# Or if already cloned without submodules:
git submodule init
git submodule update
```

---

## Option 2: Standalone Directory

If you prefer not to use submodules, you can download Storm the Keep directly into your repository.

### Download and Extract

```bash
# Download the latest release
curl -L https://github.com/gaming-microsoft/stormthekeep/archive/refs/heads/main.zip -o stormthekeep.zip

# Extract to your repo
unzip stormthekeep.zip
mv stormthekeep-main stormthekeep

# Remove the zip file
rm stormthekeep.zip

# Commit the app
git add stormthekeep
git commit -m "Add Storm the Keep onboarding experience"
```

> **Note:** With this approach, you won't automatically receive updates. You'll need to manually download and replace the directory when new versions are released.

---

## Running Storm the Keep

Once installed, start the development server:

```bash
cd stormthekeep

# Install dependencies
npm install

# Start the app (runs both frontend and backend)
npm run dev
```

The app will be available at `http://localhost:3000`.

---

## Next Steps

After installation, you'll need to configure Storm the Keep for your repository:

👉 **[Configuration Guide](./CONFIGURATION.md)** - Learn how to define agents and quests for your team's onboarding experience.
