# Plain text via stdin only. The caller supplies an isolated working directory.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$job = ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voices = @($synth.GetInstalledVoices() | Where-Object { $_.Enabled } | ForEach-Object {
        [PSCustomObject]@{
            name = $_.VoiceInfo.Name
            gender = $_.VoiceInfo.Gender.ToString()
            culture = $_.VoiceInfo.Culture.Name
        }
    })
    if ($job.mode -eq 'list') {
        [Console]::Write((ConvertTo-Json -InputObject $voices -Compress))
    } else {
        $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(
            22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
            [System.Speech.AudioFormat.AudioChannel]::Mono)
        $synth.Rate = [int]$job.rate
        $index = 0
        foreach ($segment in $job.segments) {
            if ($voices.name -cnotcontains $segment.voice) { throw "Voice unavailable" }
            $synth.SelectVoice($segment.voice)
            $synth.SetOutputToWaveFile([IO.Path]::Combine([Environment]::CurrentDirectory, "$index.wav"), $format)
            $synth.Speak([string]$segment.text)
            $synth.SetOutputToNull()
            $index++
        }
    }
} finally {
    $synth.Dispose()
}
