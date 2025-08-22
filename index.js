#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const https = require('https');

const COLORS = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m'
};

const TEMPLATE_REPO = 'atimtakus/Ordinals_Template'; // Update this
const CURRENT_VERSION = '2.0.0'; // Update this with each release

class OrdinalsTemplateCLI {
  constructor() {
    this.projectRoot = process.cwd();
    this.templateVersion = this.getTemplateVersion();
  }

  log(message, color = 'white') {
    console.log(`${COLORS[color]}${message}${COLORS.reset}`);
  }

  error(message) {
    this.log(`❌ ${message}`, 'red');
  }

  success(message) {
    this.log(`✅ ${message}`, 'green');
  }

  info(message) {
    this.log(`ℹ️  ${message}`, 'blue');
  }

  warning(message) {
    this.log(`⚠️  ${message}`, 'yellow');
  }

  getTemplateVersion() {
    try {
      const packagePath = path.join(this.projectRoot, 'package.json');
      if (fs.existsSync(packagePath)) {
        const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
        return pkg.ordinalsTemplateVersion || pkg.version || '1.0.0';
      }
      return '1.0.0';
    } catch (error) {
      return '1.0.0';
    }
  }

  async checkForUpdates() {
    return new Promise((resolve) => {
      const url = `https://api.github.com/repos/${TEMPLATE_REPO}/releases/latest`;
      
      https.get(url, { headers: { 'User-Agent': 'ordinals-template-cli' } }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            const release = JSON.parse(data);
            const latestVersion = release.tag_name.replace('v', '');
            resolve({
              hasUpdate: this.compareVersions(latestVersion, this.templateVersion) > 0,
              latestVersion,
              currentVersion: this.templateVersion,
              releaseNotes: release.body
            });
          } catch (error) {
            resolve({ hasUpdate: false, error: 'Failed to check for updates' });
          }
        });
      }).on('error', () => {
        resolve({ hasUpdate: false, error: 'Failed to check for updates' });
      });
    });
  }

  compareVersions(a, b) {
    const aParts = a.split('.').map(Number);
    const bParts = b.split('.').map(Number);
    
    for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
      const aPart = aParts[i] || 0;
      const bPart = bParts[i] || 0;
      
      if (aPart > bPart) return 1;
      if (aPart < bPart) return -1;
    }
    return 0;
  }

  isOrdinalsProject() {
    const packagePath = path.join(this.projectRoot, 'package.json');
    const vitePath = path.join(this.projectRoot, 'vite.config.js');
    
    if (!fs.existsSync(packagePath) || !fs.existsSync(vitePath)) {
      return false;
    }

    try {
      const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
      const viteConfig = fs.readFileSync(vitePath, 'utf8');
      
      return (
        pkg.dependencies?.['vite-plugin-singlefile'] ||
        pkg.devDependencies?.['vite-plugin-singlefile'] ||
        viteConfig.includes('viteSingleFile')
      );
    } catch (error) {
      return false;
    }
  }

  backupProject() {
    const backupDir = path.join(this.projectRoot, '.ordinals-backup');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `backup-${timestamp}`);

    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // Files to backup
    const filesToBackup = [
      'package.json',
      'vite.config.js',
      'README.md',
      'src',
      'public'
    ];

    fs.mkdirSync(backupPath, { recursive: true });

    filesToBackup.forEach(file => {
      const srcPath = path.join(this.projectRoot, file);
      const destPath = path.join(backupPath, file);
      
      if (fs.existsSync(srcPath)) {
        if (fs.statSync(srcPath).isDirectory()) {
          this.copyDir(srcPath, destPath);
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    });

    return backupPath;
  }

  copyDir(src, dest) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }

    const entries = fs.readdirSync(src, { withFileTypes: true });

    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);

      if (entry.isDirectory()) {
        this.copyDir(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }

  updateViteConfig() {
    const vitePath = path.join(this.projectRoot, 'vite.config.js');
    
    if (!fs.existsSync(vitePath)) {
      this.warning('vite.config.js not found, creating new one...');
    }

    const newViteConfig = `import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const cleanForOrdinals = () => {
  return {
    name: "clean-for-ordinals",
    // Handle HTML files
    transformIndexHtml(html) {
      return html
        // Remove "https://ordinals.com" from script sources
        .replace(
          /<script\\s+src="https:\\/\\/ordinals\\.com\\/content\\/([^"]+)"><\\/script>/g,
          '<script src="/content/$1"></script>'
        )
        // Remove the testing code block
        .replace(/\\/\\/ THIS PART IS FOR TESTING ONLY[\\s\\S]*?\\/\\/ TESTING END\\s*/, "")
        // Uncomment the inscription_id line
        .replace(
          /\\/\\/let inscription_id = window\\.location\\.pathname\\.split\\("\\/"\\)\\.pop\\(\\);/,
          "let inscription_id = window.location.pathname.split(\\"/\\").pop();"
        )
        // Remove any remaining https://ordinals.com references
        .replace(/https:\\/\\/ordinals\\.com/g, "");
    },
    // Handle all other files (JS, CSS, etc.)
    generateBundle(options, bundle) {
      Object.keys(bundle).forEach(fileName => {
        const file = bundle[fileName];
        if (file.type === 'chunk' && file.code) {
          // Remove https://ordinals.com from JavaScript code
          file.code = file.code.replace(/https:\\/\\/ordinals\\.com/g, "");
        } else if (file.type === 'asset' && typeof file.source === 'string') {
          // Remove https://ordinals.com from CSS and other text assets
          file.source = file.source.replace(/https:\\/\\/ordinals\\.com/g, "");
        }
      });
    }
  };
};

export default defineConfig(({ command }) => {
  // Check for build target from environment variable
  const buildTarget = process.env.BUILD_TARGET || 'ordinals';
  
  // Determine which plugins to use based on build target
  const getPlugins = () => {
    if (command === "build") {
      if (buildTarget === 'standard') {
        // For Standard: only use viteSingleFile, no HTML cleaning
        return [viteSingleFile()];
      } else {
        // For Ordinals (default): use both plugins
        return [viteSingleFile(), cleanForOrdinals()];
      }
    } else {
      // Development mode
      return [viteSingleFile()];
    }
  };

  return {
    plugins: getPlugins(),
    build: {
      target: "esnext",
      polyfillModulePreload: false,
      rollupOptions: {
        output: {
          interop: "auto", // Disable interop helpers that may add extra snippets
        },
      },
    },
  };
});`;

    fs.writeFileSync(vitePath, newViteConfig);
    this.success('Updated vite.config.js with latest configuration');
  }

  updatePackageJson() {
    const packagePath = path.join(this.projectRoot, 'package.json');
    
    if (fs.existsSync(packagePath)) {
      const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
      
      // Update scripts
      pkg.scripts = {
        ...pkg.scripts,
        "build": "vite build",
        "build:standard": "BUILD_TARGET=standard vite build",
        "build:ordinals": "BUILD_TARGET=ordinals vite build",
        "dev": "vite",
        "preview": "vite preview"
      };

      // Update template version
      pkg.ordinalsTemplateVersion = CURRENT_VERSION;

      // Ensure required dependencies
      if (!pkg.devDependencies) pkg.devDependencies = {};
      if (!pkg.devDependencies['vite']) pkg.devDependencies['vite'] = '^5.0.0';
      if (!pkg.devDependencies['vite-plugin-singlefile']) {
        pkg.devDependencies['vite-plugin-singlefile'] = '^2.0.0';
      }

      fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
      this.success('Updated package.json with latest scripts and version');
    }
  }

  async performUpdate(options = {}) {
    try {
      this.info('🚀 Starting Ordinals Template update...\n');

      // Backup current project
      if (!options.skipBackup) {
        this.info('📦 Creating backup...');
        const backupPath = this.backupProject();
        this.success(`Backup created at: ${backupPath}\n`);
      }

      // Update configuration files
      this.info('🔧 Updating configuration files...');
      this.updateViteConfig();
      this.updatePackageJson();

      // Install/update dependencies
      if (!options.skipInstall) {
        this.info('📦 Installing dependencies...');
        try {
          execSync('npm install', { stdio: 'pipe', cwd: this.projectRoot });
          this.success('Dependencies updated successfully');
        } catch (error) {
          this.warning('Failed to install dependencies automatically. Please run "npm install" manually.');
        }
      }

      this.success('\n🎉 Template updated successfully!');
      this.info('New features:');
      this.info('  • Dual build targets (standard & ordinals)');
      this.info('  • Enhanced URL cleaning for all file types');
      this.info('  • Improved build configuration');
      this.info('\nAvailable commands:');
      this.info('  • npm run build:standard - Standard web build');
      this.info('  • npm run build:ordinals - Ordinals-ready build');

    } catch (error) {
      this.error(`Update failed: ${error.message}`);
      process.exit(1);
    }
  }

  async createNewProject(projectName) {
    if (!projectName) {
      this.error('Project name is required. Usage: npx ordinals-template create <project-name>');
      return;
    }

    const projectPath = path.join(process.cwd(), projectName);

    // Check if directory already exists
    if (fs.existsSync(projectPath)) {
      this.error(`Directory '${projectName}' already exists!`);
      return;
    }

    try {
      this.info(`🚀 Creating new Ordinals project: ${projectName}\n`);

      // Create project directory
      fs.mkdirSync(projectPath, { recursive: true });

      // Clone or download template
      this.info('📦 Downloading template...');
      try {
        // Try to clone the repository
        execSync(`git clone https://github.com/${TEMPLATE_REPO}.git ${projectPath}`, { stdio: 'pipe' });
        
        // Remove .git directory to start fresh
        const gitDir = path.join(projectPath, '.git');
        if (fs.existsSync(gitDir)) {
          execSync(`rm -rf "${gitDir}"`, { stdio: 'pipe' });
        }
      } catch (cloneError) {
        this.warning('Git clone failed, downloading template manually...');
        await this.downloadTemplate(projectPath);
      }

      // Update package.json with project name
      const packagePath = path.join(projectPath, 'package.json');
      if (fs.existsSync(packagePath)) {
        const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
        pkg.name = projectName;
        pkg.ordinalsTemplateVersion = CURRENT_VERSION;
        fs.writeFileSync(packagePath, JSON.stringify(pkg, null, 2));
      }

      // Install dependencies
      this.info('📦 Installing dependencies...');
      process.chdir(projectPath);
      execSync('npm install', { stdio: 'inherit' });

      // Initialize git repository
      this.info('🔧 Initializing git repository...');
      execSync('git init', { stdio: 'pipe' });
      execSync('git add .', { stdio: 'pipe' });
      execSync('git commit -m "Initial commit from Ordinals template"', { stdio: 'pipe' });

      this.success(`\n🎉 Project '${projectName}' created successfully!\n`);
      this.info('Next steps:');
      this.info(`  cd ${projectName}`);
      this.info('  npm run dev          # Start development server');
      this.info('  npm run build:ordinals # Build for Ordinals inscription');
      this.info('  npm run build:standard # Build for web deployment\n');
      this.info('📚 Documentation: https://github.com/' + TEMPLATE_REPO);
      this.info('🎨 Start coding your generative art in src/main.js!');

    } catch (error) {
      this.error(`Failed to create project: ${error.message}`);
      
      // Cleanup on failure
      if (fs.existsSync(projectPath)) {
        execSync(`rm -rf "${projectPath}"`, { stdio: 'pipe' });
      }
      process.exit(1);
    }
  }

  async downloadTemplate(projectPath) {
    // Fallback method to download template files manually
    const templateFiles = {
      'package.json': this.getTemplatePackageJson(),
      'vite.config.js': this.getTemplateViteConfig(),
      'index.html': this.getTemplateIndexHtml(),
      'src/main.js': this.getTemplateMainJs(),
      'README.md': this.getTemplateReadme(),
      '.gitignore': this.getTemplateGitignore()
    };

    for (const [filePath, content] of Object.entries(templateFiles)) {
      const fullPath = path.join(projectPath, filePath);
      const dir = path.dirname(fullPath);
      
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(fullPath, content);
    }
  }

  getTemplatePackageJson() {
    return JSON.stringify({
      "name": "ordinals-generative-art",
      "private": true,
      "version": "1.0.0",
      "type": "module",
      "ordinalsTemplateVersion": CURRENT_VERSION,
      "scripts": {
        "dev": "vite",
        "build": "vite build",
        "build:standard": "BUILD_TARGET=standard vite build",
        "build:ordinals": "BUILD_TARGET=ordinals vite build",
        "preview": "vite preview"
      },
      "devDependencies": {
        "vite": "^5.0.0",
        "vite-plugin-singlefile": "^2.0.0"
      }
    }, null, 2);
  }

  getTemplateViteConfig() {
    return `import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const cleanForOrdinals = () => {
  return {
    name: "clean-for-ordinals",
    transformIndexHtml(html) {
      return html
        .replace(
          /<script\\s+src="https:\\/\\/ordinals\\.com\\/content\\/([^"]+)"><\\/script>/g,
          '<script src="/content/$1"></script>'
        )
        .replace(/\\/\\/ THIS PART IS FOR TESTING ONLY[\\s\\S]*?\\/\\/ TESTING END\\s*/, "")
        .replace(
          /\\/\\/let inscription_id = window\\.location\\.pathname\\.split\\("\\/"\\)\\.pop\\(\\);/,
          "let inscription_id = window.location.pathname.split(\\"/\\").pop();"
        )
        .replace(/https:\\/\\/ordinals\\.com/g, "");
    },
    generateBundle(options, bundle) {
      Object.keys(bundle).forEach(fileName => {
        const file = bundle[fileName];
        if (file.type === 'chunk' && file.code) {
          file.code = file.code.replace(/https:\\/\\/ordinals\\.com/g, "");
        } else if (file.type === 'asset' && typeof file.source === 'string') {
          file.source = file.source.replace(/https:\\/\\/ordinals\\.com/g, "");
        }
      });
    }
  };
};

export default defineConfig(({ command }) => {
  const buildTarget = process.env.BUILD_TARGET || 'ordinals';
  
  const getPlugins = () => {
    if (command === "build") {
      if (buildTarget === 'standard') {
        return [viteSingleFile()];
      } else {
        return [viteSingleFile(), cleanForOrdinals()];
      }
    } else {
      return [viteSingleFile()];
    }
  };

  return {
    plugins: getPlugins(),
    build: {
      target: "esnext",
      polyfillModulePreload: false,
      rollupOptions: {
        output: {
          interop: "auto",
        },
      },
    },
  };
});`;
  }

  getTemplateIndexHtml() {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ordinals Generative Art</title>
    <style>
      body {
        margin: 0;
        padding: 0;
        background: #000;
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 100vh;
        font-family: monospace;
        color: white;
      }
      #app {
        text-align: center;
      }
      canvas {
        border: 1px solid #333;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div id="app">
      <h1>🎨 Ordinals Generative Art</h1>
      <canvas id="canvas" width="800" height="800"></canvas>
      <p>Click canvas to regenerate</p>
    </div>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>`;
  }

  getTemplateMainJs() {
    return `// THIS PART IS FOR TESTING ONLY
// Remove this section when building for production
const urlParams = new URLSearchParams(window.location.search);
const testSeed = urlParams.get('seed') || Math.random().toString();
// TESTING END

// Uncomment this line for production (ordinals build will do this automatically)
//let inscription_id = window.location.pathname.split("/").pop();

// Use test seed in development, inscription_id in production
const seed = typeof inscription_id !== 'undefined' ? inscription_id : testSeed;

// Simple seeded random number generator
function seededRandom(seed) {
  let x = Math.sin(parseInt(seed, 36) || 1) * 10000;
  return x - Math.floor(x);
}

// Generate art based on seed
function generateArt(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  
  // Clear canvas
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
  
  // Set random seed
  let random = seededRandom(seed);
  
  // Generate deterministic art
  const numShapes = 20 + Math.floor(random * 30);
  
  for (let i = 0; i < numShapes; i++) {
    // Update random for each shape
    random = seededRandom(seed + i);
    
    const x = random * width;
    random = seededRandom(seed + i + 1);
    const y = random * height;
    random = seededRandom(seed + i + 2);
    const radius = 10 + random * 50;
    random = seededRandom(seed + i + 3);
    
    const hue = random * 360;
    const saturation = 50 + random * 50;
    const lightness = 30 + random * 40;
    
    ctx.fillStyle = \`hsl(\${hue}, \${saturation}%, \${lightness}%)\`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Initialize
const canvas = document.getElementById('canvas');
generateArt(canvas, seed);

// Regenerate on click (development only)
canvas.addEventListener('click', () => {
  const newSeed = Math.random().toString();
  generateArt(canvas, newSeed);
});

console.log('Art generated with seed:', seed);`;
  }

  getTemplateReadme() {
    return `# 🎨 Generative Art for Ordinals

This is a generative art project built with the Ordinals Template.

## 🚀 Getting Started

\`\`\`bash
# Development
npm run dev

# Build for Ordinals inscription
npm run build:ordinals

# Build for web deployment
npm run build:standard
\`\`\`

## 🎯 How it works

- **Development**: Uses URL parameters for testing different seeds
- **Production**: Uses the inscription ID as the seed for deterministic art
- **Dual builds**: Standard build keeps all URLs, Ordinals build removes external references

## 🔧 Customization

Edit \`src/main.js\` to create your unique generative art!

## 📚 Resources

- [Ordinals Guide](https://pdudko.com/genart-guide-for-ordinals/)
- [Vite Documentation](https://vitejs.dev/)

Happy creating! 🎨✨`;
  }

  getTemplateGitignore() {
    return `# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
lerna-debug.log*

node_modules
dist
dist-ssr
*.local

# Editor directories and files
.vscode/*
!.vscode/extensions.json
.idea
.DS_Store
*.suo
*.ntvs*
*.njsproj
*.sln
*.sw?

# Ordinals backups
.ordinals-backup/`;
  }

  showHelp() {
    this.log('\n🎨 Ordinals Template CLI\n', 'cyan');
    this.log('Usage: npx ordinals-template [command] [options]\n');
    this.log('Commands:');
    this.log('  create <name>       Create a new Ordinals project');
    this.log('  update              Update existing template to latest version');
    this.log('  check               Check for available updates');
    this.log('  version             Show current template version');
    this.log('  help                Show this help message\n');
    this.log('Examples:');
    this.log('  npx ordinals-template create my-art-project');
    this.log('  npx ordinals-template update --skip-backup');
    this.log('  npx ordinals-template check\n');
    this.log('Update Options:');
    this.log('  --skip-backup       Skip creating backup during update');
    this.log('  --skip-install      Skip npm install during update');
  }

  async run() {
    const args = process.argv.slice(2);
    const command = args[0];
    const projectName = args[1];
    const options = {
      skipBackup: args.includes('--skip-backup'),
      skipInstall: args.includes('--skip-install')
    };

    // Handle create command (doesn't need project validation)
    if (command === 'create') {
      await this.createNewProject(projectName);
      return;
    }

    // Handle help command
    if (command === 'help' || !command) {
      this.showHelp();
      return;
    }

    // Check if we're in an Ordinals project for other commands
    if (!this.isOrdinalsProject()) {
      this.error('This doesn\'t appear to be an Ordinals template project.');
      this.info('To create a new project: npx ordinals-template create <project-name>');
      this.info('To update existing: Make sure you\'re in a directory with vite.config.js and package.json');
      return;
    }

    switch (command) {
      case 'update':
        await this.performUpdate(options);
        break;
        
      case 'check':
        this.info('🔍 Checking for updates...');
        const updateInfo = await this.checkForUpdates();
        if (updateInfo.error) {
          this.error(updateInfo.error);
        } else if (updateInfo.hasUpdate) {
          this.info(`📦 Update available: v${updateInfo.latestVersion} (current: v${updateInfo.currentVersion})`);
          this.info('Run "npx ordinals-template update" to update');
        } else {
          this.success('✨ You\'re using the latest version!');
        }
        break;
        
      case 'version':
        this.info(`Current template version: v${this.templateVersion}`);
        break;
        
      default:
        this.error(`Unknown command: ${command}`);
        this.showHelp();
        break;
    }
  }
}

// Run CLI
const cli = new OrdinalsTemplateCLI();
cli.run().catch(error => {
  console.error('❌ CLI Error:', error.message);
  process.exit(1);
});