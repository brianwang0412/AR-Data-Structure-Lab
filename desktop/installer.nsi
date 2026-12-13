; Offline, per-user test installer. Never recursively deletes installation directories.
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
Name "AR Data Structure Lab 未簽章測試版"
InstallDir "$LOCALAPPDATA\Programs\AR Data Structure Lab Test"
RequestExecutionLevel user
SetCompressor /SOLID zlib
ShowInstDetails show
ShowUninstDetails show
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ARDataStructureLabTest"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_COMPONENTS
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE DirectoryLeave
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\AR Data Structure Lab.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "TradChinese"
Var ValidationResult

Function ValidateTarget
  StrCpy $ValidationResult 1
  ; NSIS GetFullPathName uses existing-path expansion and clears missing directories.
  ; Win32 normalization accepts a dedicated directory that has not been created yet.
  System::Call 'kernel32::GetFullPathNameW(w "$INSTDIR", i ${NSIS_MAX_STRLEN}, w .r0, p 0)i.r1'
  ${If} $1 = 0
    Return
  ${EndIf}
  ${If} $1 >= ${NSIS_MAX_STRLEN}
    Return
  ${EndIf}
  StrCpy $INSTDIR $0
  StrLen $0 $INSTDIR
  ${If} $0 < 5
    Return
  ${EndIf}
  ${If} $0 > 180
    Return
  ${EndIf}
  StrCpy $0 $INSTDIR 2
  ${If} $0 == "\\"
    Return
  ${EndIf}
  ${GetRoot} "$INSTDIR" $1
  StrCpy $1 "$1\"
  System::Call 'kernel32::GetDriveTypeW(w r1)i.r2'
  ${If} $2 != 3
  ${AndIf} $2 != 2
    Return
  ${EndIf}
  ; Reject junctions/symlinks, including ancestors, to prevent redirected writes/deletes.
  StrCpy $1 $INSTDIR
  target_ancestor:
    System::Call 'kernel32::GetFileAttributesW(w r1)i.r2'
    ${If} $2 <> -1
      IntOp $2 $2 & 0x400
      ${If} $2 != 0
        Return
      ${EndIf}
    ${EndIf}
    ${GetParent} "$1" $2
    ${If} $2 == ""
      Goto target_empty
    ${EndIf}
    ${If} $2 == $1
      Goto target_empty
    ${EndIf}
    StrCpy $1 $2
    Goto target_ancestor
  target_empty:
  System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR")i.r0'
  IntCmp $0 -1 target_valid
  IntOp $0 $0 & 0x10
  IntCmp $0 0 target_reject
  StrCpy $1 ""
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*"
  IfErrors target_reject
  target_files:
    ${If} $1 == ""
      FindClose $0
      Goto target_valid
    ${EndIf}
    ${If} $1 != "."
    ${AndIf} $1 != ".."
      FindClose $0
      Return
    ${EndIf}
    FindNext $0 $1
    Goto target_files
  target_valid:
    StrCpy $ValidationResult 0
  target_reject:
    Return
FunctionEnd

Function .onInit
  SetShellVarContext current
  SetRegView 64
  ${IfNot} ${RunningX64}
    SetErrorLevel 2
    Abort
  ${EndIf}
  ; Public read-only validation mode for CI: exits before creating files/registry/shortcuts.
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} "$0" "/VALIDATEONLY" $1
  ${IfNot} ${Errors}
    ; /D is sanitized by NSIS before .onInit. QA must test the exact raw target,
    ; including invalid paths, rather than silently testing the fallback directory.
    ClearErrors
    ${GetOptions} "$0" "/TARGET=" $1
    ${If} ${Errors}
      SetErrorLevel 2
      Quit
    ${EndIf}
    StrCpy $INSTDIR $1
    Call ValidateTarget
    ${If} $ValidationResult == 0
      SetErrorLevel 0
    ${Else}
      SetErrorLevel 2
    ${EndIf}
    Quit
  ${EndIf}
  ; Only the read-only mode supports /S. A misspelled QA flag must never install silently.
  IfSilent 0 arlab_interactive
    SetErrorLevel 2
    Abort
  arlab_interactive:
  ReadRegStr $0 HKCU "${REGKEY}" "InstallLocation"
  ${If} $0 != ""
    IfSilent +2
      MessageBox MB_ICONSTOP "請先匯出場景並解除舊測試版，再安裝新版。匯出的 JSON 不會自動刪除。"
    SetErrorLevel 2
    Abort
  ${EndIf}
FunctionEnd

Function DirectoryLeave
  Call ValidateTarget
  ${If} $ValidationResult != 0
    MessageBox MB_ICONSTOP "請選擇本機的空白專用資料夾，路徑不超過 180 字；不接受網路路徑、連結或已有其他檔案的目錄。"
    Abort
  ${EndIf}
FunctionEnd

Section "AR 實驗室（必要）" MainSection
  SectionIn RO
  Call ValidateTarget
  ${If} $ValidationResult != 0
    SetErrorLevel 2
    Abort
  ${EndIf}
  SetOverwrite off
  ClearErrors
  !include "${BUILD_RESOURCES_DIR}\generated\install-files.nsh"
  ${If} ${Errors}
    IfSilent +2
      MessageBox MB_ICONSTOP "無法完整寫入程式。請選擇有寫入權限的空白專用資料夾；測試版不自動提權。"
    SetErrorLevel 2
    Abort
  ${EndIf}
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "AR Data Structure Lab（未簽章測試版）"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\AR Data Structure Lab.exe"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
  WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
  CreateDirectory "$SMPROGRAMS\AR Data Structure Lab Test"
  CreateShortcut "$SMPROGRAMS\AR Data Structure Lab Test\AR 實驗室.lnk" "$INSTDIR\AR Data Structure Lab.exe"
SectionEnd

Section /o "建立桌面捷徑"
  CreateShortcut "$DESKTOP\AR Data Structure Lab Test.lnk" "$INSTDIR\AR Data Structure Lab.exe"
SectionEnd

Function un.onInit
  SetShellVarContext current
  SetRegView 64
  ReadRegStr $0 HKCU "${REGKEY}" "InstallLocation"
  ${If} $0 == ""
    SetErrorLevel 2
    Abort
  ${EndIf}
  GetFullPathName $0 "$0"
  GetFullPathName $INSTDIR "$INSTDIR"
  ${If} $0 != $INSTDIR
    SetErrorLevel 2
    Abort
  ${EndIf}
  ; Recheck every ancestor before deletion; installation-time checks alone are insufficient.
  StrCpy $1 $INSTDIR
  un_ancestor:
    System::Call 'kernel32::GetFileAttributesW(w r1)i.r2'
    ${If} $2 <> -1
      IntOp $2 $2 & 0x400
      ${If} $2 != 0
        SetErrorLevel 2
        Abort
      ${EndIf}
    ${EndIf}
    ${GetParent} "$1" $2
    ${If} $2 == ""
      Goto un_marker
    ${EndIf}
    ${If} $2 == $1
      Goto un_marker
    ${EndIf}
    StrCpy $1 $2
    Goto un_ancestor
  un_marker:
  !include "${BUILD_RESOURCES_DIR}\generated\uninstall-verify.nsh"
  ClearErrors
  FileOpen $0 "$INSTDIR\ARLAB-INSTALLATION.txt" r
  ${If} ${Errors}
    SetErrorLevel 2
    Abort
  ${EndIf}
  FileRead $0 $1 13
  FileClose $0
  ${If} $1 != "ARLAB-TEST-v1"
    SetErrorLevel 2
    Abort
  ${EndIf}
  ; A running executable is write-locked. Refuse partial uninstall; never terminate it.
  IfFileExists "$INSTDIR\AR Data Structure Lab.exe" 0 un_checked
  ClearErrors
  FileOpen $0 "$INSTDIR\AR Data Structure Lab.exe" a
  ${If} ${Errors}
    IfSilent +2
      MessageBox MB_ICONSTOP "請先關閉 AR 實驗室，再解除安裝。"
    SetErrorLevel 2
    Abort
  ${EndIf}
  FileClose $0
  un_checked:
FunctionEnd

Section "Uninstall"
  ; Only this build's exact manifest entries. Unknown files and exported scenes remain.
  SetOutPath "$TEMP"
  !include "${BUILD_RESOURCES_DIR}\generated\uninstall-files.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  Delete "$DESKTOP\AR Data Structure Lab Test.lnk"
  Delete "$SMPROGRAMS\AR Data Structure Lab Test\AR 實驗室.lnk"
  RMDir "$SMPROGRAMS\AR Data Structure Lab Test"
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
