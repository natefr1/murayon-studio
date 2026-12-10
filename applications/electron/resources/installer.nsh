; Closes any running MURAYON Studio (including background processes left by a
; stuck window) so the installer can replace its files.
!macro customInit
  nsExec::Exec 'taskkill /F /T /IM "MURAYON Studio.exe"'
  Sleep 500
!macroend

!macro customUnInit
  nsExec::Exec 'taskkill /F /T /IM "MURAYON Studio.exe"'
  Sleep 500
!macroend
