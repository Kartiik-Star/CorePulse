; StatDeck v0.3.0 — Custom 2-Folder Install, Update, Repair & Complete Uninstall Hooks
; -------------------------------------------------------------------------------------
; Used by StatDeck-Multi.exe (NSIS setup installer).
; Strictly manages ONLY 2 folders on Windows:
;   1. Program folder:  $INSTDIR  (C:\Program Files\StatDeck in perMachine mode)
;   2. App data folder: $LOCALAPPDATA\io.github.kartiikstar.statdeck
;
; Version-aware behavior when re-running StatDeck-Multi.exe:
;   - Newer installer than installed  -> Prompts "Update StatDeck now?" (keeps settings & skins)
;   - Same version already installed  -> Prompts "Repair / Reinstall" vs "Uninstall"
;   - Older installer than installed  -> Warns before downgrading a newer version
;
; Complete Uninstall behavior:
;   - YES    -> Wipe EVERYTHING (both folders, legacy %APPDATA%, shortcuts & HKLM/HKCU registry keys)
;   - NO     -> Delete app files only (keep saved settings, skins & data in Folder 2)
;   - CANCEL -> Abort uninstall

!include "LogicLib.nsh"

!define STATDECK_TARGET_VERSION "0.3.0"
!define STATDECK_REG_KEY "Software\io.github.kartiikstar.statdeck"

; Inline numeric major.minor.patch compare without external plugin dependency.
; Sets $R9 to:
;   "1"  -> installer (NEW_VER) is NEWER than installed (OLD_VER) => Update StatDeck
;   "0"  -> same version                                          => Repair / Uninstall
;   "-1" -> installer (NEW_VER) is OLDER than installed (OLD_VER) => Downgrade warning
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
    ; Extract part from $R0 into $R2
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

    ; Extract part from $R1 into $R5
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

!macro NSIS_HOOK_PREINSTALL
  ; Close any running StatDeck instance before installing, updating, or repairing.
  nsExec::ExecToStack 'taskkill /F /IM "StatDeck.exe" /T'
  Pop $0
  Pop $1

  ; Detect installed version across HKLM (Program Files) and HKCU (legacy per-user).
  ReadRegStr $R8 HKLM "${STATDECK_REG_KEY}" "InstallVersion"
  ${If} $R8 == ""
    ReadRegStr $R8 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\StatDeck" "DisplayVersion"
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.statdeck" "DisplayVersion"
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

  ${If} ${FileExists} "$INSTDIR\StatDeck.exe"
    ${If} $R8 != ""
      !insertmacro STATDECK_COMPARE_VERSIONS "${STATDECK_TARGET_VERSION}" "$R8"
    ${Else}
      StrCpy $R8 "older"
      StrCpy $R9 "1"
    ${EndIf}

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
        "StatDeck v${STATDECK_TARGET_VERSION} is already installed in:$\n$INSTDIR$\n$\n• Click YES to Repair / Reinstall (keeps saved settings & skins)$\n• Click NO to Uninstall StatDeck now$\n• Click CANCEL to exit" \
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
  ; Record installed version & exact 2-folder paths in HKLM (and HKCU for fast lookup).
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "InstallVersion" "${STATDECK_TARGET_VERSION}"
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "${STATDECK_REG_KEY}" "DataDir" "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "InstallVersion" "${STATDECK_TARGET_VERSION}"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${STATDECK_REG_KEY}" "DataDir" "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
  DetailPrint "StatDeck v${STATDECK_TARGET_VERSION} ready. Strictly 2 folders used:"
  DetailPrint "  1. $INSTDIR"
  DetailPrint "  2. $LOCALAPPDATA\io.github.kartiikstar.statdeck"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  nsExec::ExecToStack 'taskkill /F /IM "StatDeck.exe" /T'
  Pop $0
  Pop $1

  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
    "Remove ALL StatDeck files, settings, skins, and cached data?$\n$\nFolders to be managed:$\n1. $INSTDIR$\n2. $LOCALAPPDATA\io.github.kartiikstar.statdeck$\n$\n• Click YES to delete EVERYTHING (complete uninstall, zero leftovers)$\n• Click NO to delete app files only (keep saved settings & skins)$\n• Click CANCEL to stop uninstall" \
    /SD IDNO IDYES _sd_wipe_all IDNO _sd_keep_data
  Abort

  _sd_wipe_all:
    WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "1"
    Goto _sd_pre_done

  _sd_keep_data:
    WriteRegStr HKCU "Software\StatDeckUninstall" "WipeAll" "0"

  _sd_pre_done:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadRegStr $0 HKCU "Software\StatDeckUninstall" "WipeAll"
  DeleteRegKey HKCU "Software\StatDeckUninstall"

  ${If} $0 == "1"
    ; Remove Folder 2: AppData (settings, skins, WebView2 cache)
    RMDir /r "$LOCALAPPDATA\io.github.kartiikstar.statdeck"
    RMDir /r "$APPDATA\io.github.kartiikstar.statdeck"

    ; Remove auto-start entries, shortcuts, and all StatDeck registry keys
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
    DeleteRegValue HKLM "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
    DeleteRegKey HKLM "${STATDECK_REG_KEY}"
    DeleteRegKey HKCU "${STATDECK_REG_KEY}"
    DeleteRegKey HKLM "Software\StatDeck"
    DeleteRegKey HKCU "Software\StatDeck"
    Delete "$DESKTOP\StatDeck.lnk"
    Delete "$SMPROGRAMS\StatDeck.lnk"
    RMDir /r "$SMPROGRAMS\StatDeck"
    SetShellVarContext all
    Delete "$DESKTOP\StatDeck.lnk"
    Delete "$SMPROGRAMS\StatDeck.lnk"
    RMDir /r "$SMPROGRAMS\StatDeck"
    SetShellVarContext current

    ; Remove Folder 1 completely (Program Files or legacy LOCALAPPDATA folder)
    RMDir /r "$INSTDIR"
    DetailPrint "Complete uninstall finished — both StatDeck folders and all traces removed."
  ${Else}
    ; Remove app files, shortcuts, and empty app folder; keep user settings & skins in AppData intact.
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
    DeleteRegValue HKLM "Software\Microsoft\Windows\CurrentVersion\Run" "StatDeck"
    Delete "$DESKTOP\StatDeck.lnk"
    Delete "$SMPROGRAMS\StatDeck.lnk"
    RMDir /r "$SMPROGRAMS\StatDeck"
    SetShellVarContext all
    Delete "$DESKTOP\StatDeck.lnk"
    Delete "$SMPROGRAMS\StatDeck.lnk"
    RMDir /r "$SMPROGRAMS\StatDeck"
    SetShellVarContext current
    RMDir "$INSTDIR"
  ${EndIf}
!macroend
