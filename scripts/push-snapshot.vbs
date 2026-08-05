' Hidden launcher for push-snapshot.mjs.
'
' The Windows scheduled task runs this via wscript.exe so the Node console
' window does NOT flash on screen every minute. The cwd must be the REPO ROOT
' (the PARENT of this scripts\ folder) so node can resolve scripts\push-snapshot.mjs
' and the pusher can find .env.local. sh.Run args: 0 = hidden window, True = wait.
' WScript.Quit propagates node's exit code so the task's LastTaskResult is honest
' (without this, wscript exits 0 even when node fails and the task looks healthy).
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh  = CreateObject("WScript.Shell")
' vbs is at <repo>\scripts\push-snapshot.vbs -> go up one level to the repo root.
sh.CurrentDirectory = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
WScript.Quit sh.Run("node scripts\push-snapshot.mjs", 0, True)
