; CorePulse v0.3.0 — Custom Modern 2-Folder Install, Update, Repair & Complete Uninstall Hooks
; --------------------------------------------------------------------------------------------
; Strictly manages ONLY 2 folders on Windows:
;   1. Program folder:  $INSTDIR  (e.g. %LOCALAPPDATA%\CorePulse)
;   2. App data folder: $LOCALAPPDATA\io.github.kartiikstar.corepulse
;
; Version-aware behavior when re-running Setup:
;   - Newer installer than installed  -> Prompts "Update CorePulse now?" (keeps settings & skins)
;   - Same version already installed  -> Prompts "Repair / Reinstall" vs "Uninstall"
;   - Older installer than installed  -> Warns before downgrading a newer version
;
; Complete Uninstall behavior:
;   - Asks YES (wipe BOTH folders, legacy %APPDATA%, shortcuts & all registry keys)
;     vs NO (remove app binaries only, keep settings & skins) vs CANCEL.

!define COREPULSE_TARGET_VERSION "0.3.0"
!define COREPULSE_REG_KEY "Software\io.github.kartiikstar.corepulse"

; Inline numeric major.minor.patch compare without external plugin dependency.
; Sets $R9 to:
;   "1"  -> installer ($R0) is NEWER than installed ($R1)  => Update CorePulse
;   "0"  -> same version                                   => Repair / Uninstall
;   "-1" -> installer ($R0) is OLDER than installed ($R1)  => Downgrade warning
!macro COREPULSE_COMPARE_VERSIONS NEW_VER OLD_VER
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

  ; Compare up to 3 dot-separated numeric parts (major, minor, patch)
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

    IntCmp $R2 $R5 _cp_eq_${__LINE__} _cp_lt_${__LINE__} _cp_gt_${__LINE__}
    _cp_gt_${__LINE__}:
      StrCpy $R9 "1"
      ${ExitDo}
    _cp_lt_${__LINE__}:
      StrCpy $R9 "-1"
      ${ExitDo}
    _cp_eq_${__LINE__}:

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
  ; Close any running CorePulse instance before installing, updating, or repairing.
  nsExec::ExecToStack 'taskkill /F /IM "CorePulse.exe" /T'
  Pop $0
  Pop $1

  ; Detect installed version from CorePulse key, then Windows Uninstall registry keys.
  ReadRegStr $R8 HKCU "${COREPULSE_REG_KEY}" "InstallVersion"
  ${If} $R8 == ""
    ReadRegStr $R8 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\CorePulse" "DisplayVersion"
  ${EndIf}
  ${If} $R8 == ""
    ReadRegStr $R8 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\io.github.kartiikstar.corepulse" "DisplayVersion"
  ${EndIf}

  ${If} ${FileExists} "$INSTDIR\CorePulse.exe"
    ${If} $R8 != ""
      !insertmacro COREPULSE_COMPARE_VERSIONS "${COREPULSE_TARGET_VERSION}" "$R8"
    ${Else}
      ; Existing executable without recorded version: treat as older install ready to update.
      StrCpy $R8 "older"
      StrCpy $R9 "1"
    ${EndIf}

    ${If} $R9 == "1"
      ; Installer is NEWER => Prompt to update CorePulse!
      MessageBox MB_YESNO|MB_ICONINFORMATION \
        "CorePulse Update Available$\n$\nInstalled version: v$R8$\nNew installer version: v${COREPULSE_TARGET_VERSION}$\nLocation: $INSTDIR$\n$\nUpdate CorePulse now?$\nYour saved settings, overlay layouts, and skins in folder 2 will be preserved." \
        /SD IDYES IDYES _cp_update IDNO _cp_abort
      _cp_update:
        DetailPrint "Updating CorePulse from v$R8 to v${COREPULSE_TARGET_VERSION}..."
        Goto _cp_preinstall_done
      _cp_abort:
        Abort
    ${ElseIf} $R9 == "-1"
      ; Installed version is NEWER than this installer => Downgrade warning!
      MessageBox MB_YESNO|MB_ICONEXCLAMATION \
        "A Newer Version of CorePulse Is Already Installed$\n$\nInstalled version: v$R8$\nThis installer: v${COREPULSE_TARGET_VERSION}$\n$\nClick NO to keep your newer version (recommended).$\nClick YES only if you intentionally want to downgrade." \
        /SD IDNO IDYES _cp_downgrade IDNO _cp_abort_down
      _cp_downgrade:
        DetailPrint "Downgrading CorePulse from v$R8 to v${COREPULSE_TARGET_VERSION}..."
        Goto _cp_preinstall_done
      _cp_abort_down:
        Abort
    ${Else}
      ; Same version => Offer Repair / Reinstall vs Uninstall.
      MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
        "CorePulse v${COREPULSE_TARGET_VERSION} is already installed in:$\n$INSTDIR$\n$\n• Click YES to Repair / Reinstall (keeps saved settings & skins)$\n• Click NO to Uninstall CorePulse now$\n• Click CANCEL to exit" \
        /SD IDYES IDYES _cp_repair IDNO _cp_launch_uninst
      Abort

      _cp_launch_uninst:
        ${If} ${FileExists} "$INSTDIR\uninstall.exe"
          ExecWait '"$INSTDIR\uninstall.exe"'
        ${EndIf}
        Quit

      _cp_repair:
        DetailPrint "Repairing CorePulse v${COREPULSE_TARGET_VERSION} in $INSTDIR..."
    ${EndIf}
  ${EndIf}

  _cp_preinstall_done:
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Record installed version & exact 2-folder paths for reliable future updates/repairs.
  WriteRegStr HKCU "${COREPULSE_REG_KEY}" "InstallVersion" "${COREPULSE_TARGET_VERSION}"
  WriteRegStr HKCU "${COREPULSE_REG_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${COREPULSE_REG_KEY}" "DataDir" "$LOCALAPPDATA\io.github.kartiikstar.corepulse"
  DetailPrint "CorePulse v${COREPULSE_TARGET_VERSION} ready. Strictly 2 folders used:"
  DetailPrint "  1. $INSTDIR"
  DetailPrint "  2. $LOCALAPPDATA\io.github.kartiikstar.corepulse"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  ; Stop any running process before removing files.
  nsExec::ExecToStack 'taskkill /F /IM "CorePulse.exe" /T'
  Pop $0
  Pop $1

  ; Ask clearly whether to remove EVERYTHING (both folders + all data/settings).
  MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
    "Remove ALL CorePulse files, settings, skins, and cached data?$\n$\nFolders to be deleted:$\n1. $INSTDIR$\n2. $LOCALAPPDATA\io.github.kartiikstar.corepulse$\n$\n• Click YES to delete EVERYTHING (leaves nothing behind)$\n• Click NO to remove app binaries only (keep settings)$\n• Click CANCEL to stop uninstall" \
    /SD IDNO IDYES _cp_wipe_all IDNO _cp_keep_data
  Abort

  _cp_wipe_all:
    WriteRegStr HKCU "Software\CorePulseUninstall" "WipeAll" "1"
    Goto _cp_pre_done

  _cp_keep_data:
    WriteRegStr HKCU "Software\CorePulseUninstall" "WipeAll" "0"

  _cp_pre_done:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadRegStr $0 HKCU "Software\CorePulseUninstall" "WipeAll"
  DeleteRegKey HKCU "Software\CorePulseUninstall"

  ${If} $0 == "1"
    ; Remove Folder 2: App data / WebView2 cache / saved settings & skins
    RMDir /r "$LOCALAPPDATA\io.github.kartiikstar.corepulse"
    RMDir /r "$APPDATA\io.github.kartiikstar.corepulse"

    ; Remove auto-start entry and all CorePulse shortcuts/registry keys
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "CorePulse"
    DeleteRegKey HKCU "${COREPULSE_REG_KEY}"
    DeleteRegKey HKCU "Software\CorePulse"
    Delete "$DESKTOP\CorePulse.lnk"
    Delete "$SMPROGRAMS\CorePulse.lnk"
    RMDir /r "$SMPROGRAMS\CorePulse"

    ; Remove Folder 1 completely (even empty directory / leftover files)
    RMDir /r "$INSTDIR"
    DetailPrint "Complete uninstall finished — both CorePulse folders and all traces removed."
  ${Else}
    ; Remove empty app folder if nothing remains, keep user data folder intact.
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "CorePulse"
    Delete "$DESKTOP\CorePulse.lnk"
    Delete "$SMPROGRAMS\CorePulse.lnk"
    RMDir /r "$SMPROGRAMS\CorePulse"
    RMDir "$INSTDIR"
  ${EndIf}
!macroend
