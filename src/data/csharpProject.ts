import { CSHARP_CORE_FILES } from './csharpCore';
import { CSHARP_VIEW_FILES } from './csharpViews';
import { CSHARP_GITHUB_FILES } from './csharpGitHub';
import type { CSharpProjectFile } from '../types';

const CSHARP_ASSET_FILES: CSharpProjectFile[] = [
  {
    path: 'Assets/StatDeck.ico',
    folder: 'Assets',
    name: 'StatDeck.ico',
    language: 'binary',
    description: 'Multi-size Windows icon (16–256 px) embedded into StatDeck.exe, taskbar, Alt-Tab, window, and system tray.',
    content: '',
    binaryUrl: './assets/statdeck/StatDeck.ico',
  },
  {
    path: 'Assets/StatDeck.png',
    folder: 'Assets',
    name: 'StatDeck.png',
    language: 'binary',
    description: 'High-DPI 256×256 logo used in the WPF title bar and GitHub README.',
    content: '',
    binaryUrl: './assets/statdeck/StatDeck.png',
  },
];

export const CSHARP_PROJECT_FILES: CSharpProjectFile[] = [
  ...CSHARP_CORE_FILES,
  ...CSHARP_VIEW_FILES,
  ...CSHARP_GITHUB_FILES,
  ...CSHARP_ASSET_FILES,
];
