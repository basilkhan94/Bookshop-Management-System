# run_tests.ps1 - build bookshop and drive it through the report's test cases.
#
#   .\tests\run_tests.ps1
#
# Each case runs in its own temporary directory, because the program reads and
# writes books.dat and saves.dat in the working directory.  A case may run the
# program more than once in the same directory to test persistence across a
# restart.  Every expected substring must appear in the combined output.

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$bin  = Join-Path $root 'bin'
$exe  = Join-Path $bin 'bookshop.exe'
$tmpRoot = Join-Path $root '.test-tmp'

if (-not (Test-Path $exe)) {
    & (Join-Path $root 'build.ps1') | Out-Null
}
if (-not (Test-Path $exe)) { throw "Build failed: $exe not found" }

# --- cases ------------------------------------------------------------------
# name   : label
# runs   : one or more stdin scripts, executed in sequence in the same folder
# expect : substrings that must appear somewhere in the output
# files  : files that must exist after the run
$cases = @(
    @{ name='TC-01 first run creates files';
       runs=@("3`n9`n");
       expect=@('The catalogue is empty.');
       files=@('books.dat','saves.dat') }

    @{ name='TC-02 add a book';
       runs=@("1`n101`nThe Alchemist`nPaulo Coelho`nFiction`n15.50`n8`nn`n3`n9`n");
       expect=@('New entry made successfully.','The Alchemist','Paulo Coelho') }

    @{ name='TC-03 reject negative and zero price';
       runs=@("1`n102`nTest Title`nTest Author`nGen`n-5`n0`n18.00`n2`nn`n9`n");
       expect=@('Invalid value. Enter a positive number.','New entry made successfully.') }

    @{ name='TC-04 non-numeric menu input';
       runs=@("abc`n9`n");
       expect=@('Invalid input. Please enter a number.','Exiting. Goodbye!') }

    @{ name='TC-05 catalogue of two books';
       runs=@("1`n201`nAlpha`nAA`nG1`n10`n1`nn`n1`n202`nBeta`nBB`nG2`n20`n2`nn`n3`n9`n");
       expect=@('Catalogue (2 book(s))','Alpha','Beta') }

    @{ name='TC-06 search found and not found';
       runs=@("1`n301`nGamma`nGG`nG`n5`n5`nn`n4`n301`n4`n999`n9`n");
       expect=@('Book found:','Gamma','Book does not exist.') }

    @{ name='TC-07 update the price';
       runs=@("1`n401`nDelta`nDD`nG`n15.50`n8`nn`n5`n401`n1`n18.00`n4`n401`n9`n");
       expect=@('Book updated successfully.','Price: Rs. 18.00') }

    @{ name='TC-08 sell and accumulate sales';
       runs=@("1`n501`nEpsilon`nEE`nG`n18.00`n8`nn`n6`n501`n2`n7`n9`n");
       expect=@('Total price of this purchase: Rs. 36.00','Cumulative sales so far: Rs. 36.00') }

    @{ name='TC-09 reject a sale above stock';
       runs=@("1`n601`nZeta`nZZ`nG`n10`n6`nn`n6`n601`n20`n9`n");
       expect=@('Not enough stock. Available: 6') }

    @{ name='TC-10 delete closes the gap';
       runs=@("1`n701`nEta`nHH`nG`n10`n5`nn`n2`n701`nn`n4`n701`n3`n9`n");
       expect=@('Book deleted successfully.','Book does not exist.','The catalogue is empty.') }

    @{ name='TC-11 reset cumulative sales';
       runs=@("1`n801`nTheta`nII`nG`n10`n5`nn`n6`n801`n1`n8`ny`n7`n9`n");
       expect=@('Cumulative sales reset to 0.00.','Cumulative sales so far: Rs. 0.00') }

    @{ name='TC-12 invalid menu option';
       runs=@("abc`n10`n9`n");
       expect=@('Invalid input. Please enter a number.','Invalid option. Please choose 1-9.') }

    @{ name='TC-13 reject a duplicate book ID';
       runs=@("1`n101`nA`nB`nC`n5`n5`nn`n1`n101`nn`n9`n");
       expect=@('already exists') }

    @{ name='TC-14 data survives a restart';
       runs=@("1`n901`nIota`nJJ`nG`n7.50`n3`nn`n9`n", "4`n901`n9`n");
       expect=@('Iota','Price: Rs. 7.50') }
)

# --- run --------------------------------------------------------------------
Remove-Item $tmpRoot -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Path $tmpRoot -Force | Out-Null

$passed = 0
$failed = @()

foreach ($case in $cases) {
    $work = Join-Path $tmpRoot ([guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work -Force | Out-Null

    $combined = ''
    $runIndex = 0
    foreach ($script in $case.runs) {
        $inFile  = Join-Path $work ("_stdin_$runIndex.txt")
        $outFile = Join-Path $work ("_stdout_$runIndex.txt")
        $errFile = Join-Path $work ("_stderr_$runIndex.txt")
        [IO.File]::WriteAllText($inFile, $script)

        Start-Process -FilePath $exe `
            -WorkingDirectory $work `
            -RedirectStandardInput $inFile `
            -RedirectStandardOutput $outFile `
            -RedirectStandardError $errFile `
            -NoNewWindow -PassThru -Wait | Out-Null

        $o = if (Test-Path $outFile) { Get-Content $outFile -Raw } else { '' }
        $e = if (Test-Path $errFile) { Get-Content $errFile -Raw } else { '' }
        if ($null -eq $o) { $o = '' }
        if ($null -eq $e) { $e = '' }
        $combined += $o + $e
        $runIndex++
    }

    $missing = @($case.expect | Where-Object { -not $combined.Contains($_) })

    if ($case.ContainsKey('files')) {
        foreach ($f in $case.files) {
            if (-not (Test-Path (Join-Path $work $f))) {
                $missing += "file: $f"
            }
        }
    }

    if ($missing.Count -eq 0) {
        $passed++
        Write-Host ("PASS  " + $case.name) -ForegroundColor Green
    } else {
        $failed += [pscustomobject]@{ name=$case.name; reason=($missing -join ' | '); output=$combined }
        Write-Host ("FAIL  " + $case.name + "  -> missing: " + ($missing -join ' | ')) -ForegroundColor Red
    }
}

Write-Host ""
$total = $cases.Count
Write-Host ("{0}/{1} passed, {2} failed" -f $passed, $total, $failed.Count) -ForegroundColor Cyan

if ($failed.Count -gt 0) {
    Write-Host ""
    foreach ($f in $failed) {
        Write-Host ("--- " + $f.name + " : " + $f.reason) -ForegroundColor Yellow
        if ($f.output) {
            $preview = ($f.output -split "`n" | Select-Object -Last 16) -join "`n"
            Write-Host $preview -ForegroundColor DarkGray
        }
    }
    exit 1
}

Remove-Item $tmpRoot -Recurse -Force -ErrorAction SilentlyContinue
exit 0
