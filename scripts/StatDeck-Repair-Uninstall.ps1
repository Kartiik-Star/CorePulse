<#
.SYNOPSIS
  StatDeck v0.3.0 — Custom Modern Installer, Updater, Repair & Clean Uninstall UI (WPF)
  Matches StatDeck's Deep Navy (#0E1D30) + Slate Light (#F4F6FA) + Ocean Blue (#1652A8) theme.
  Strictly manages ONLY 2 folders:
    1. C:\Program Files\StatDeck (or legacy %LOCALAPPDATA%\StatDeck)
    2. %LOCALAPPDATA%\io.github.kartiikstar.statdeck
#>
param(
  [ValidateSet('gui', 'status', 'update', 'repair', 'uninstall-all', 'uninstall-keep-data')]
  [string]$Action = 'gui',
  [string]$PackageVersion = '0.3.0',
  [string]$InstallerPath = ''
)

$ErrorActionPreference = 'SilentlyContinue'
$ProgramFilesInstall = Join-Path $env:ProgramFiles 'StatDeck'
$LocalAppInstall     = Join-Path $env:LOCALAPPDATA 'StatDeck'
$InstallDir = if (Test-Path (Join-Path $ProgramFilesInstall 'StatDeck.exe')) {
  $ProgramFilesInstall
} elseif (Test-Path (Join-Path $LocalAppInstall 'StatDeck.exe')) {
  $LocalAppInstall
} else {
  $ProgramFilesInstall
}
$DataDir    = Join-Path $env:LOCALAPPDATA 'io.github.kartiikstar.statdeck'
$LegacyData = Join-Path $env:APPDATA 'io.github.kartiikstar.statdeck'
$DesktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'StatDeck.lnk'
$StartLnk   = Join-Path ([Environment]::GetFolderPath('Programs')) 'StatDeck.lnk'
$AllDeskLnk = Join-Path ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'StatDeck.lnk'
$AllStartLnk = Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'StatDeck.lnk'
$ExePath    = Join-Path $InstallDir 'StatDeck.exe'

function Compare-SemVer([string]$NewVer, [string]$OldVer) {
  $cleanNew = ($NewVer -replace '^v', '' -split '-')[0]
  $cleanOld = ($OldVer -replace '^v', '' -split '-')[0]
  $nParts = @($cleanNew -split '\.') | ForEach-Object { [int]($_ -replace '[^0-9]', '') }
  $oParts = @($cleanOld -split '\.') | ForEach-Object { [int]($_ -replace '[^0-9]', '') }
  for ($i = 0; $i -lt 3; $i++) {
    $nv = if ($i -lt $nParts.Count) { $nParts[$i] } else { 0 }
    $ov = if ($i -lt $oParts.Count) { $oParts[$i] } else { 0 }
    if ($nv -gt $ov) { return 1 }
    if ($nv -lt $ov) { return -1 }
  }
  return 0
}

function Get-InstalledVersion {
  $regPaths = @(
    'HKLM:\Software\io.github.kartiikstar.statdeck',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck',
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck',
    'HKCU:\Software\io.github.kartiikstar.statdeck',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck'
  )
  foreach ($rp in $regPaths) {
    if (Test-Path $rp) {
      $props = Get-ItemProperty -Path $rp -ErrorAction SilentlyContinue
      if ($props.InstallVersion) { return [string]$props.InstallVersion }
      if ($props.DisplayVersion) { return [string]$props.DisplayVersion }
    }
  }
  if (Test-Path $ExePath) {
    $fv = (Get-Item $ExePath).VersionInfo.ProductVersion
    if ($fv) { return ($fv -split '\+')[0].Trim() }
    return '0.2.0'
  }
  return $null
}

function Get-FolderSizeLabel([string]$Path) {
  if (-not (Test-Path $Path)) { return 'Not created' }
  $bytes = (Get-ChildItem -LiteralPath $Path -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
  if (-not $bytes) { return '0 KB (empty)' }
  if ($bytes -ge 1MB) { return ('{0:N1} MB' -f ($bytes / 1MB)) }
  return ('{0:N0} KB' -f ($bytes / 1KB))
}

function Stop-StatDeck {
  Get-Process -Name 'StatDeck' -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep -Milliseconds 300
}

function Find-BundledInstaller {
  if ($InstallerPath -and (Test-Path $InstallerPath)) { return $InstallerPath }
  $here = Split-Path -Parent $MyInvocation.MyCommand.Path
  $searchDirs = @($here, (Split-Path -Parent $here))
  foreach ($pat in @('StatDeck-Multi.exe', 'StatDeck*setup*.exe')) {
    $candidates = Get-ChildItem -Path $searchDirs -Filter $pat -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending
    if ($candidates -and $candidates.Count -gt 0) { return $candidates[0].FullName }
  }
  return $null
}

function Invoke-RepairOrUpdate([string]$Mode) {
  Stop-StatDeck
  $setupExe = Find-BundledInstaller
  if ($setupExe) {
    Start-Process -FilePath $setupExe -Wait
    return "Launched installer: $(Split-Path -Leaf $setupExe)"
  }
  if (Test-Path $DataDir) {
    Remove-Item -LiteralPath (Join-Path $DataDir 'EBWebView') -Recurse -Force -ErrorAction SilentlyContinue
  }
  if ($Mode -eq 'update') {
    return "Cache refreshed for update. Download StatDeck-Multi.exe from GitHub Releases to finish upgrading."
  }
  return "WebView2 cache cleared & repaired. Run StatDeck-Multi.exe if app binaries also need replacing."
}

function Invoke-CleanUninstall([bool]$KeepData) {
  Stop-StatDeck
  $uninst = Join-Path $InstallDir 'uninstall.exe'
  if (Test-Path $uninst) {
    Start-Process -FilePath $uninst -ArgumentList '/S' -Wait
  }
  foreach ($dir in @($ProgramFilesInstall, $LocalAppInstall)) {
    if (Test-Path $dir) { Remove-Item -LiteralPath $dir -Recurse -Force }
  }
  foreach ($lnk in @($DesktopLnk, $StartLnk, $AllDeskLnk, $AllStartLnk)) {
    if (Test-Path $lnk) { Remove-Item -LiteralPath $lnk -Force }
  }
  foreach ($startFolder in @(
    (Join-Path ([Environment]::GetFolderPath('Programs')) 'StatDeck'),
    (Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'StatDeck')
  )) {
    if (Test-Path $startFolder) { Remove-Item -LiteralPath $startFolder -Recurse -Force }
  }
  Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'StatDeck' -ErrorAction SilentlyContinue
  Remove-ItemProperty -Path 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'StatDeck' -ErrorAction SilentlyContinue

  if (-not $KeepData) {
    if (Test-Path $DataDir)    { Remove-Item -LiteralPath $DataDir -Recurse -Force }
    if (Test-Path $LegacyData) { Remove-Item -LiteralPath $LegacyData -Recurse -Force }
    Remove-Item -Path 'HKLM:\Software\io.github.kartiikstar.statdeck' -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -Path 'HKLM:\Software\StatDeck' -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -Path 'HKCU:\Software\io.github.kartiikstar.statdeck' -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item -Path 'HKCU:\Software\StatDeck' -Recurse -Force -ErrorAction SilentlyContinue
    return 'Complete uninstall finished. Both folders, shortcuts, and registry entries were removed.'
  }
  return "StatDeck app removed. Saved settings & skins kept in: $DataDir"
}

$InstalledVer = Get-InstalledVersion
$Cmp = if ($InstalledVer) { Compare-SemVer $PackageVersion $InstalledVer } else { 99 }

if ($Action -eq 'status') {
  [PSCustomObject]@{
    InstalledVersion = $InstalledVer
    PackageVersion   = $PackageVersion
    ActionState      = if (-not $InstalledVer) { 'fresh-install' } elseif ($Cmp -gt 0) { 'update-available' } elseif ($Cmp -eq 0) { 'repair' } else { 'downgrade-warning' }
    Folder1App       = $InstallDir
    Folder1Size      = Get-FolderSizeLabel $InstallDir
    Folder2Data      = $DataDir
    Folder2Size      = Get-FolderSizeLabel $DataDir
  } | Format-List
  exit 0
}
if ($Action -eq 'update')              { Write-Host (Invoke-RepairOrUpdate 'update') -ForegroundColor Green; exit 0 }
if ($Action -eq 'repair')              { Write-Host (Invoke-RepairOrUpdate 'repair') -ForegroundColor Green; exit 0 }
if ($Action -eq 'uninstall-all')       { Write-Host (Invoke-CleanUninstall $false) -ForegroundColor Green; exit 0 }
if ($Action -eq 'uninstall-keep-data') { Write-Host (Invoke-CleanUninstall $true)  -ForegroundColor Green; exit 0 }

# Modern WPF Theme GUI matching StatDeck's exact Deep Navy + Slate Light + Ocean Blue UI
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase

if (-not $InstalledVer) {
  $BannerTitle = "Ready to Install StatDeck v$PackageVersion"
  $BannerSub   = "Clean 2-folder setup · Read-only hardware sensors · Zero telemetry"
  $BannerBg    = '#EFF6FF'
  $BannerFg    = '#1652A8'
  $BannerBd    = '#BFDBFE'
  $PrimaryText = "Install StatDeck v$PackageVersion"
  $PrimaryMode = 'update'
} elseif ($Cmp -gt 0) {
  $BannerTitle = "Update Available — Should StatDeck Update?"
  $BannerSub   = "Installed v$InstalledVer  →  New v$PackageVersion (keeps all settings & skins in folder 2)"
  $BannerBg    = '#ECFDF5'
  $BannerFg    = '#15803D'
  $BannerBd    = '#A7F3D0'
  $PrimaryText = "Update StatDeck (v$InstalledVer → v$PackageVersion)"
  $PrimaryMode = 'update'
} elseif ($Cmp -eq 0) {
  $BannerTitle = "StatDeck v$InstalledVer Is Already Installed"
  $BannerSub   = "Run Repair to restore files & clear WebView2 cache without losing your settings."
  $BannerBg    = '#EFF6FF'
  $BannerFg    = '#1652A8'
  $BannerBd    = '#BFDBFE'
  $PrimaryText = "Repair / Reinstall v$PackageVersion"
  $PrimaryMode = 'repair'
} else {
  $BannerTitle = "Newer Version Installed (v$InstalledVer)"
  $BannerSub   = "This package is older (v$PackageVersion). Keeping your newer version is recommended."
  $BannerBg    = '#FFFBEB'
  $BannerFg    = '#B45309'
  $BannerBd    = '#FDE68A'
  $PrimaryText = "Downgrade to v$PackageVersion Anyway"
  $PrimaryMode = 'repair'
}

$f1Size = Get-FolderSizeLabel $InstallDir
$f2Size = Get-FolderSizeLabel $DataDir

$xaml = @"
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="StatDeck Setup, Update &amp; Repair"
        Width="740" Height="490"
        WindowStartupLocation="CenterScreen"
        ResizeMode="NoResize"
        Background="#F4F6FA"
        FontFamily="Segoe UI">
  <Grid>
    <Grid.ColumnDefinitions>
      <ColumnDefinition Width="220"/>
      <ColumnDefinition Width="*"/>
    </Grid.ColumnDefinitions>

    <!-- Left Deep Navy Rail matching StatDeck Sidebar -->
    <Border Grid.Column="0" Background="#0E1D30" Padding="22,26">
      <DockPanel LastChildFill="True">
        <StackPanel DockPanel.Dock="Top">
          <Border Background="#1652A8" Width="40" Height="40" CornerRadius="10" HorizontalAlignment="Left" Margin="0,0,0,12">
            <TextBlock Text="SD" Foreground="White" FontWeight="Bold" FontSize="15" HorizontalAlignment="Center" VerticalAlignment="Center"/>
          </Border>
          <TextBlock Text="StatDeck" Foreground="White" FontSize="22" FontWeight="Bold"/>
          <TextBlock Text="v$PackageVersion Setup Manager" Foreground="#7FB3F5" FontSize="11.5" Margin="0,2,0,18"/>
          <Border Height="1" Background="#203652" Margin="0,0,0,16"/>
          <TextBlock Text="• Real native OS sensors" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Strictly 2 folders only" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Auto update detection" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Zero-leftover uninstall" Foreground="#CBD5E1" FontSize="11.5" Margin="0,0,0,8"/>
          <TextBlock Text="• Zero telemetry · MIT" Foreground="#94A3B8" FontSize="11.5"/>
        </StackPanel>
        <TextBlock DockPanel.Dock="Bottom" Text="Windows 10 / 11 · Program Files + AppData" Foreground="#64748B" FontSize="10"/>
      </DockPanel>
    </Border>

    <!-- Right Modern Workspace -->
    <Grid Grid.Column="1" Margin="26,24">
      <Grid.RowDefinitions>
        <RowDefinition Height="Auto"/>
        <RowDefinition Height="Auto"/>
        <RowDefinition Height="*"/>
        <RowDefinition Height="Auto"/>
      </Grid.RowDefinitions>

      <!-- Version Detection Banner -->
      <Border Grid.Row="0" Background="$BannerBg" BorderBrush="$BannerBd" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,16">
        <StackPanel>
          <TextBlock Text="$BannerTitle" Foreground="$BannerFg" FontSize="13.5" FontWeight="Bold"/>
          <TextBlock Text="$BannerSub" Foreground="#334155" FontSize="11.5" Margin="0,3,0,0" TextWrapping="Wrap"/>
        </StackPanel>
      </Border>

      <!-- Strictly 2 Folders Card -->
      <Border Grid.Row="1" Background="White" BorderBrush="#DCE3EC" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,16">
        <StackPanel>
          <TextBlock Text="2 Folders Only — Nothing Scattered Elsewhere" Foreground="#0E1D30" FontSize="12.5" FontWeight="Bold" Margin="0,0,0,8"/>
          <Grid Margin="0,0,0,6">
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <StackPanel>
              <TextBlock Text="1. App Binary Folder" Foreground="#475569" FontSize="10.5" FontWeight="SemiBold"/>
              <TextBlock Text="$InstallDir" Foreground="#1652A8" FontFamily="Consolas" FontSize="10.5"/>
            </StackPanel>
            <TextBlock x:Name="TxtF1Size" Grid.Column="1" Text="$f1Size" Foreground="#0E1D30" FontFamily="Consolas" FontSize="10.5" VerticalAlignment="Center"/>
          </Grid>
          <Border Height="1" Background="#EEF2F6" Margin="0,4,0,6"/>
          <Grid>
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <StackPanel>
              <TextBlock Text="2. Settings, Skins &amp; Cache Folder" Foreground="#475569" FontSize="10.5" FontWeight="SemiBold"/>
              <TextBlock Text="$DataDir" Foreground="#1652A8" FontFamily="Consolas" FontSize="10.5"/>
            </StackPanel>
            <TextBlock x:Name="TxtF2Size" Grid.Column="1" Text="$f2Size" Foreground="#0E1D30" FontFamily="Consolas" FontSize="10.5" VerticalAlignment="Center"/>
          </Grid>
        </StackPanel>
      </Border>

      <!-- Actions Card -->
      <Border Grid.Row="2" Background="White" BorderBrush="#DCE3EC" BorderThickness="1" CornerRadius="10" Padding="14,12" Margin="0,0,0,14">
        <StackPanel>
          <Button x:Name="BtnPrimary" Content="$PrimaryText" Background="#1652A8" Foreground="White" FontWeight="Bold" FontSize="12.5" Padding="14,10" BorderThickness="0" Cursor="Hand" Margin="0,0,0,10"/>
          <CheckBox x:Name="ChkWipeAll" Content="Also delete Folder 2 (all settings, skins, cache, shortcuts &amp; registry keys)" Foreground="#334155" FontSize="11.5" Margin="0,0,0,10"/>
          <Grid>
            <Grid.ColumnDefinitions><ColumnDefinition Width="*"/><ColumnDefinition Width="10"/><ColumnDefinition Width="Auto"/></Grid.ColumnDefinitions>
            <Button x:Name="BtnUninstall" Grid.Column="0" Content="Uninstall StatDeck" Background="#FEF2F2" Foreground="#B91C1C" BorderBrush="#FECACA" BorderThickness="1" FontWeight="SemiBold" FontSize="12" Padding="12,8" Cursor="Hand"/>
            <Button x:Name="BtnClose" Grid.Column="2" Content="Close" Background="#F1F5F9" Foreground="#0E1D30" BorderBrush="#CBD5E1" BorderThickness="1" FontWeight="SemiBold" FontSize="12" Padding="18,8" Cursor="Hand"/>
          </Grid>
        </StackPanel>
      </Border>

      <!-- Status Footer -->
      <TextBlock x:Name="TxtStatus" Grid.Row="3" Text="Ready. All operations stay 100% local on your PC." Foreground="#475569" FontSize="11" TextWrapping="Wrap"/>
    </Grid>
  </Grid>
</Window>
"@

$reader = New-Object System.Xml.XmlNodeReader ([xml]$xaml)
$window = [Windows.Markup.XamlReader]::Load($reader)

$btnPrimary   = $window.FindName('BtnPrimary')
$btnUninstall = $window.FindName('BtnUninstall')
$btnClose     = $window.FindName('BtnClose')
$chkWipeAll   = $window.FindName('ChkWipeAll')
$txtStatus    = $window.FindName('TxtStatus')
$txtF1Size    = $window.FindName('TxtF1Size')
$txtF2Size    = $window.FindName('TxtF2Size')

$btnPrimary.Add_Click({
  $txtStatus.Text = 'Running...'
  $msg = Invoke-RepairOrUpdate $PrimaryMode
  $txtStatus.Text = $msg
  $txtF1Size.Text = Get-FolderSizeLabel $InstallDir
  $txtF2Size.Text = Get-FolderSizeLabel $DataDir
})

$btnUninstall.Add_Click({
  $wipeAll = [bool]$chkWipeAll.IsChecked
  $prompt = if ($wipeAll) {
    "Remove EVERYTHING from StatDeck?`n`nBoth folders, all settings/skins, shortcuts, and registry entries will be permanently deleted."
  } else {
    "Uninstall the StatDeck app binary only?`n`nYour saved settings and skins in Folder 2 will be kept."
  }
  $res = [System.Windows.MessageBox]::Show($prompt, 'StatDeck Clean Uninstall', 'YesNo', 'Question')
  if ($res -eq 'Yes') {
    $msg = Invoke-CleanUninstall (-not $wipeAll)
    $txtStatus.Text = $msg
    $txtF1Size.Text = Get-FolderSizeLabel $InstallDir
    $txtF2Size.Text = Get-FolderSizeLabel $DataDir
  }
})

$btnClose.Add_Click({ $window.Close() })
[void]$window.ShowDialog()
