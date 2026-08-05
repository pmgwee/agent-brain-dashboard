' Hidden launcher for push-snapshot.mjs.
'
' The Windows scheduled task runs this via wscript.exe so the Node console
' window does NOT flash on screen every minute. Run args: 0 = hidden window,
' True = wait for node to finish (so the task's LastTaskResult reflects the
' pusher's exit code). Cwd is set to the repo root (this file's parent dir) so
' the pusher finds scripts/push-snapshot.mjs and .env.local.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
sh.CurrentDirectory = fso.GetParentFolderName(WScript.ScriptFullName)
sh.Run "node scripts\push-snapshot.mjs", 0, True
