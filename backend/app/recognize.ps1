# Offline only. The recognizer receives a PCM stream and never opens the microphone.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$installed = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
$english = $installed | Where-Object { $_.Culture.Name -like 'en-*' } | Select-Object -First 1
if (-not $english) { throw 'No local English recognizer' }
$audio = New-Object System.IO.MemoryStream
$recognizer = New-Object System.Speech.Recognition.SpeechRecognitionEngine($english)
try {
    [Console]::OpenStandardInput().CopyTo($audio)
    $audio.Position = 0
    $recognizer.SetInputToWaveStream($audio)
    $recognizer.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
    $recognizer.InitialSilenceTimeout = [TimeSpan]::FromSeconds(6)
    $recognizer.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(750)
    $results = @()
    for ($i=0; $i -lt 15; $i++) {
        try {
            $result = $recognizer.Recognize()
        } catch [System.InvalidOperationException] {
            # SAPI detaches a finite stream after returning its last result.
            if ($results.Count -and $audio.Position -eq $audio.Length) { break }
            throw
        }
        if (-not $result) { break }
        $results += $result.Text
    }
    [Console]::Write(($results -join ' '))
} finally {
    $recognizer.Dispose()
    $audio.Dispose()
}
