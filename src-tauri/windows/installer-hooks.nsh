; StatDeck v0.3.0 — Custom 2-Folder Install, Update, Repair & Complete Uninstall Hooks
; -------------------------------------------------------------------------------------
; Used by StatDeck-v0.3-Windows-Setup.exe (NSIS perMachine).
; Strictly manages ONLY 2 folders on Windows:
;   1. Program folder:  $INSTDIR  (C:\Program Files\StatDeck)
;   2. App data folder: $LOCALAPPDATA\io.github.kartiikstar.statdeck
;
; Version-aware behavior when re-running StatDeck-v0.3-Windows-Setup.exe:
;   - Fresh install     -> Standard wizard into Program Files + AppData
;   - Older installed   -> Prompts "Update StatDeck now?" (keeps settings & skins)
;   - Same installed    -> Prompts Repair / Reinstall (keeps settings) vs Uninstall
;   - Newer installed   -> Warns before downgrading (defaults to NO = safe)
;
; Uninstall behavior:
;   - YES    -> Complete delete (both folders, legacy %APPDATA%, shortcuts & HKLM/HKCU keys)
;   - NO     -> App files only (keeps saved settings, skins & data in Folder 2)
;   - CANCEL -> Stop uninstall
;   - Silent (/S) -> Deletes app files only unless /DELETEAPPDATA is also passed

!include "LogicLib.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"

!define STATDECK_TARGET_VERSION "0.3.0"
!define STATDECK_REG_KEY "Software\io.github.kartiikstar.statdeck"

; Inline numeric major.minor.patch compare without external plugin dependency.
; Sets $R9 to: "1" (NEW > OLD), "0" (equal), or "-1" (NEW < OLD).
!macro STATDECK_COMPARE_VERSIONS NEW_VER OLD_VER
  Push $R0
  Push $R1
  Push $R2
  Push $R3
  Push $R4
  Push $R5
  Push $R6
  Push $R7

  StrCpy $R0 "${NEW_VER}"
  StrCpy $R1 "${OLD_VER}"
  StrCpy $R9 "0"

  StrCpy $R7 0
  ${Do}
    StrCpy $R2 $R0
    StrCpy $R3 0
    ${Do}
      StrCpy $R4 $R2 1 $R3
      ${If} $R4 == ""
      ${OrIf} $R4 == "."
        ${ExitDo}
      ${EndIf}
      IntOp $R3 $R3 + 1
    ${Loop}
    StrCpy $R2 $R0 $R3
    ${If} $R4 == "."
      IntOp $R3 $R3 + 1
      StrCpy $R0 $R0 "" $R3
    ${Else}
      StrCpy $R0 ""
    ${EndIf}
    ${If} $R2 == ""
      StrCpy $R2 "0"
    ${EndIf}

    StrCpy $R5 $R1
    StrCpy $R3 0
    ${Do}
      StrCpy $R6 $R5 1 $R3
      ${If} $R6 == ""
      ${OrIf} $R6 == "."
        ${ExitDo}
      ${EndIf}
      IntOp $R3 $R3 + 1
    ${Loop}
    StrCpy $R5 $R1 $R3
    ${If} $R6 == "."
      IntOp $R3 $R3 + 1
      StrCpy $R1 $R1 "" $R3
    ${Else}
      StrCpy $R1 ""
    ${EndIf}
    ${If} $R5 == ""
      StrCpy $R5 "0"
    ${EndIf}

    IntOp $R2 $R2 + 0
    IntOp $R5 $R5 + 0
    ${If} $R2 > $R5
      StrCpy $R9 "1"
      ${ExitDo}
    ${ElseIf} $R2 < $R5
      StrCpy $R9 "-1"
      ${ExitDo}
    ${EndIf}

    IntOp $R7 $R7 + 1
    ${If} $R7 >= 3
      ${ExitDo}
    ${EndIf}
  ${Loop}

  Pop $R7
  Pop $R6
  Pop $R5
  Pop $R4
  Pop $R3
  Pop $R2
  Pop $R1
  Pop $R0
!macroend

!macro STATDECK_KILL_RUNNING
  ; Close running StatDeck processes cleanly without errors on fresh install.
  nsExec::ExecToStack 'taskkill /F /IM "statdeck.exe" /T'
  Pop $0
  Pop $1
  nsExec::ExecToStack 'taskkill /F /IM "StatDeck.exe" /T'
  Pop $0
  Pop $1
!macroend

!macro STATDECK_READ_INSTALLED_VERSION
  StrCpy $R8 ""

  ; Check 64-bit HKLM hive first (where perMachine 64-bit Tauri writes Uninstall info).
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  ReadRegStr $R8 HKLM "${STATDECK_REG_KEY}" "InstallVersion"
  ${If} $R8 == ""
    ReadRegStr $R8 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck" "DisplayVersion"
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck" "DisplayVersion"
  ${EndIf}

  ; Fallback to 32-bit HKLM view (WOW6432Node) in case an older installer wrote there.
  ${If} $R8 == ""
    SetRegView 32
    ReadRegStr $R8 HKLM "${STATDECK_REG_KEY}" "InstallVersion"
    ${If} $R8 == ""
      ReadRegStr $R8 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck" "DisplayVersion"
    ${EndIf}
  ${EndIf}

  ; Fallback to HKCU (legacy per-user installs).
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKCU "${STATDECK_REG_KEY}" "InstallVersion"
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck" "DisplayVersion"
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck" "DisplayVersion"
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  ; Only check for update/repair/downgrade if an existing binary is present.
  ${If} ${FileExists} "$INSTDIR\statdeck.exe"
  ${OrIf} ${FileExists} "$INSTDIR\StatDeck.exe"
    !insertmacro STATDECK_KILL_RUNNING
    !insertmacro STATDECK_READ_INSTALLED_VERSION

    ${If} $R8 != ""
      !insertmacro STATDECK_COMPARE_VERSIONS "${STATDECK_TARGET_VERSION}" "$R8"
    ${Else}
      StrCpy $R8 "older"
      StrCpy $R9 "1"
    ${EndIf}

    IfSilent _sd_preinstall_done

    ${If} $R9 == "1"
      MessageBox MB_YESNO|MB_ICONINFORMATION \
        "StatDeck Update Available$\n$\nInstalled version: v$R8$\nNew installer version: v${STATDECK_TARGET_VERSION}$\nLocation: $INSTDIR$\n$\nUpdate StatDeck now?$\nYour saved settings, overlay layouts, and skins in AppData will be preserved." \
        /SD IDYES IDYES _sd_update IDNO _sd_abort
      _sd_update:
        DetailPrint "Updating StatDeck from v$R8 to v${STATDECK_TARGET_VERSION}..."
        Goto _sd_preinstall_done
      _sd_abort:
        Abort
    ${ElseIf} $R9 == "-1"
      MessageBox MB_YESNO|MB_ICONEXCLAMATION \
        "A Newer Version of StatDeck Is Already Installed$\n$\nInstalled version: v$R8$\nThis installer: v${STATDECK_TARGET_VERSION}$\n$\nClick NO to keep your newer version (recommended).$\nClick YES only if you intentionally want to downgrade." \
        /SD IDNO IDYES _sd_downgrade IDNO _sd_abort_down
      _sd_downgrade:
        DetailPrint "Downgrading StatDeck from v$R8 to v${STATDECK_TARGET_VERSION}..."
        Goto _sd_preinstall_done
      _sd_abort_down:
        Abort
    ${Else}
      MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
        "StatDeck v${STATDECK_TARGET_VERSION} is already installed in:$\n$INSTDIR$\n$\nClick YES to Repair / Reinstall (keeps saved settings & skins)$\nClick NO to Uninstall StatDeck now$\nClick CANCEL to exit" \
        /SD IDYES IDYES _sd_repair IDNO _sd_launch_uninst
      Abort

      _sd_launch_uninst:
        ${If} ${FileExists} "$INSTDIR\uninstall.exe"
          ExecWait '"$INSTDIR\uninstall.exe"'
        ${EndIf}
        Quit

      _sd_repair:
        DetailPrint "Repairing StatDeck v${STATDECK_TARGET_VERSION} in $INSTDIR..."
    ${EndIf}
  ${EndIf}

  _sd_preinstall_done:
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
  SetShellVarContext current
  StrCpy $R7 "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
  SetShellVarContext all
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "InstallVersion" "${STATDECK_TARGET_VERSION}"
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "DataDir" "$R7"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "InstallVersion" "${STATDECK_TARGET_VERSION}"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "DataDir" "$R7"
  DetailPrint "StatDeck v${STATDECK_TARGET_VERSION} installed. Strictly 2 folders used:"
  DetailPrint "  1. $INSTDIR"
  DetailPrint "  2. $R7"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro STATDECK_KILL_RUNNING

  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}

  ; Default: keep saved settings unless user explicitly chooses Complete Uninstall or /DELETEAPPDATA.
  WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "0"

  ; Check /DELETEAPPDATA flag for silent/scripted uninstalls.
  ${GetOptions} $CMDLINE "/DELETEAPPDATA" $R0
  ${IfNot} ${Errors}
    WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "1"
    StrCpy $DeleteAppDataCheckboxState 1
    Goto _sd_pre_done
  ${EndIf}

  ; If silent without /DELETEAPPDATA, skip blocking dialog and keep user data safe.
  IfSilent _sd_pre_done

  SetShellVarContext current
  StrCpy $R7 "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
  SetShellVarContext all

  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
    "Choose how to uninstall StatDeck:$\n$\nFolder 1 (App): $INSTDIR$\nFolder 2 (Settings & Skins): $R7$\n$\nClick YES to DELETE EVERYTHING (both folders, zero leftovers)$\nClick NO to delete app files ONLY (keep saved settings & skins)$\nClick CANCEL to stop uninstall" \
    /SD IDNO IDYES _sd_wipe_all IDNO _sd_keep_data
  Abort

  _sd_wipe_all:
    WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "1"
    StrCpy $DeleteAppDataCheckboxState 1
    Goto _sd_pre_done

  _sd_keep_data:
    WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "0"
    StrCpy $DeleteAppDataCheckboxState 0

  _sd_pre_done:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadRegStr $0 HKCU "Software\StatDeckUninstall" "WipeAll"
  DeleteRegKey HKCU "Software\StatDeckUninstall"

  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}

  ; Always clean auto-start entries and shortcuts (both all-users and current-user).
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
  DeleteRegValue HKLM "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
  Delete "$DESKTOP\StatDeck.lnk"
  Delete "$SMPROGRAMS\StatDeck.lnk"
  RMDir /r "$SMPROGRAMS\StatDeck"

  SetShellVarContext current
  Delete "$DESKTOP\StatDeck.lnk"
  Delete "$SMPROGRAMS\StatDeck.lnk"
  RMDir /r "$SMPROGRAMS\StatDeck"
  SetShellVarContext all

  ${If} $0 == "1"
    ; Complete delete: wipe Folder 2 (real user AppData), legacy %APPDATA%, and all registry keys (64-bit & 32-bit).
    SetShellVarContext current
    RMDir /r "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
    RMDir /r "$APPDATA\io.github.kartiikstar.statdeck"
    SetShellVarContext all

    DeleteRegKey HKLM "${STATDECK_REG_KEY}"
    DeleteRegKey HKCU "${STATDECK_REG_KEY}"
    DeleteRegKey HKLM "Software\StatDeck"
    DeleteRegKey HKCU "Software\StatDeck"
    SetRegView 32
    DeleteRegKey HKLM "${STATDECK_REG_KEY}"
    DeleteRegKey HKLM "Software\StatDeck"
    ${If} ${RunningX64}
      SetRegView 64
    ${EndIf}

    RMDir /r "$INSTDIR"
    DetailPrint "Complete uninstall finished — both StatDeck folders and all registry traces removed."
  ${Else}
    ; App-only delete: remove empty app folder if nothing left, keep Folder 2 settings & skins intact.
    RMDir "$INSTDIR"
  ${EndIf}
!macroend
