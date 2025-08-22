# 🛠️ Ordinals Template CLI


> 🚀 **Create and update Bitcoin Ordinals generative art projects instantly**

## ⚡ Quick Start

### 🆕 Create New Project
```bash
npx ordinals-template-cli create my-awesome-art
cd my-awesome-art
npm run dev
```

### 🔄 Update Existing Project
```bash
npx ordinals-template-cli update
```

## 📋 Commands

| Command | Description |
|---------|-------------|
| `create <name>` | Create new Ordinals project |
| `update` | Update existing project to latest template |
| `check` | Check for available updates |
| `version` | Show current template version |
| `help` | Show help information |

## 🎯 What You Get

### 📁 Project Structure
```
my-awesome-art/
├── package.json          # Ready-to-use build scripts
├── vite.config.js        # Dual-build configuration
├── index.html           # Clean template
├── src/main.js          # Sample generative art
└── README.md           # Instructions
```

### 🔧 Build Commands
```bash
npm run dev                # Development server
npm run build:ordinals     # Build for Bitcoin inscription
npm run build:standard     # Build for web deployment
```

## ✨ Features

- 🎨 **Instant Setup** - Production-ready projects in seconds
- 🔄 **Safe Updates** - Automatic backups before changes
- ₿ **Ordinals Ready** - Optimized for Bitcoin inscriptions
- 🌐 **Dual Builds** - Web and Ordinals versions
- 🛡️ **Smart Detection** - Automatically finds Ordinals projects

## 🎨 Sample Art Included

The generated project includes working generative art that:
- Uses inscription ID as seed for deterministic generation
- Works perfectly on Bitcoin Ordinals
- Includes development testing features
- Ready to customize for your style

## 🚀 Build Process

### For Bitcoin Ordinals:
```bash
npm run build:ordinals
# Creates single HTML file in dist/
# Removes external URLs automatically
# Ready for inscription!
```

### For Web:
```bash
npm run build:standard
# Standard web build
# Keeps all features intact
```

## 🔧 Requirements

- **Node.js** 14+ 
- **Git** (for project creation)
- Internet connection (for updates)

## 🐛 Troubleshooting

**"Not an Ordinals project" error?**
```bash
# Make sure you're in project directory with vite.config.js
# Or create new project: npx ordinals-template-cli create my-project
```

**Permission errors?**
```bash
sudo npx ordinals-template-cli create my-project
# Or fix NPM permissions globally
```

**Update failed?**
```bash
# Check .ordinals-backup/ folder for your files
# Try: npx ordinals-template-cli update --skip-install
```

## 🙏 Credits

Built on [Pawel Dudko's](https://github.com/pdudko) boilerplate.  
Read his [Ordinals Guide](https://pdudko.com/genart-guide-for-ordinals/) for best practices.

## 📄 License

MIT - Create amazing Ordinals art! 🎨

---

<div align="center">

**⭐ Star if this helps you create awesome Bitcoin Ordinals art! ⭐**

</div>
