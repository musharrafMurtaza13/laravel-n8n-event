@echo off
rem Starts n8n on this PC with the settings the School Portal workflow needs.
rem The secret is read from backend\.env, so it is never typed or copied by hand.
setlocal
set "LARAVEL_WEBHOOK_SECRET="
for /f "usebackq tokens=1,* delims==" %%a in ("%~dp0..\backend\.env") do if "%%a"=="WEBHOOK_SECRET" set "LARAVEL_WEBHOOK_SECRET=%%b"
if not defined LARAVEL_WEBHOOK_SECRET (
  echo WEBHOOK_SECRET is empty in backend\.env. Fill it in first.
  pause
  exit /b 1
)
set "NODE_FUNCTION_ALLOW_BUILTIN=crypto"
set "N8N_BLOCK_ENV_ACCESS_IN_NODE=false"
echo Starting n8n. Keep this window open. Address: http://localhost:5678
call npx n8n
pause
