@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

echo.
echo === PlacementHub Git Push ===
echo.

git status -sb
echo.

set "MSG="
if not "%~1"=="" (
  set "MSG=%*"
) else (
  set /p "MSG=Commit message: "
)

if not defined MSG goto :no_msg
if "!MSG!"=="" goto :no_msg

git add -A
git status -sb
echo.

git commit -m "!MSG!"
if errorlevel 1 (
  echo.
  echo Nothing to commit, or commit failed.
  goto :end
)

echo.
git push origin main
if errorlevel 1 (
  echo.
  echo Push failed. Try: git pull --rebase origin main
  echo Then run this batch file again.
  goto :end
)

echo.
echo Done.
git status -sb
goto :end

:no_msg
echo No commit message. Cancelled.
goto :end

:end
echo.
pause
endlocal
