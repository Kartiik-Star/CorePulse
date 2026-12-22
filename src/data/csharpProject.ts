import { CSHARP_CORE_FILES } from './csharpCore';
import { CSHARP_VIEW_FILES } from './csharpViews';
import { CSHARP_GITHUB_FILES } from './csharpGitHub';
import type { CSharpProjectFile } from '../types';

const CSHARP_ASSET_FILES: CSharpProjectFile[] = [
  {
    path: 'Assets/CorePulse.ico',
    folder: 'Assets',
    name: 'CorePulse.ico',
    language: 'binary',
    description: 'Multi-size Windows icon (16–256 px) embedded into CorePulse.exe, taskbar, Alt-Tab, window, and system tray.',
    content: '',
    binaryUrl: './assets/corepulse/CorePulse.ico',
  },
  {
    path: 'Assets/CorePulse.png',
    folder: 'Assets',
    name: 'CorePulse.png',
    language: 'binary',
    description: 'High-DPI 256×256 logo used in the WPF title bar and GitHub README.',
    content: '',
    binaryUrl: './assets/corepulse/CorePulse.png',
  },
];

export const CSHARP_PROJECT_FILES: CSharpProjectFile[] = [
  ...CSHARP_CORE_FILES,
  ...CSHARP_VIEW_FILES,
  ...CSHARP_GITHUB_FILES,
  ...CSHARP_ASSET_FILES,
];
