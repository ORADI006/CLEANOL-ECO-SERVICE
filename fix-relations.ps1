$root = 'C:\Users\LENOVO\Documents\ol-eco-service\src'
$utf8 = New-Object Text.UTF8Encoding($false)

# 1. Fonction one() dans format.ts
$fmt = Join-Path $root 'lib\format.ts'
$t = [IO.File]::ReadAllText($fmt)
if ($t -notmatch 'export function one<') {
  $t += "`r`n// Supabase renvoie parfois une relation sous forme de liste : on prend le premier élément.`r`nexport function one<T>(value: T | T[] | null | undefined): T | undefined {`r`n  return Array.isArray(value) ? value[0] : (value ?? undefined);`r`n}`r`n"
  [IO.File]::WriteAllText($fmt, $t, $utf8)
}

# 2. Pages concernées
$files = @(
  'app\admin\abonnements\page.tsx','app\admin\collectes\page.tsx','app\admin\depenses\page.tsx',
  'app\admin\paiements\page.tsx','app\admin\reclamations\page.tsx','app\admin\tricycles\page.tsx',
  'app\espace-agent\page.tsx','app\espace-client\page.tsx'
)
foreach ($f in $files) {
  $p = Join-Path $root $f
  $t = [IO.File]::ReadAllText($p)
  $t = [regex]::Replace($t, '\b([a-z]\w*)\.(profiles|plans|plots|vehicles|agent|customer|expense_categories|payment_receipts)\?\.', 'one($1.$2)?.')
  $t = $t.Replace('c.plots ? `${c.plots.reference}, ${c.plots.address}` : "—"', 'one(c.plots) ? `${one(c.plots)!.reference}, ${one(c.plots)!.address}` : "—"')
  $t = $t.Replace('{c.plots.access_instructions}', '{one(c.plots)?.access_instructions}')
  $t = $t.Replace('${c.customer.phone}', '${one(c.customer)?.phone}')
  if ($t -notmatch '\bone,|, one\b|\{ one ') {
    $t = [regex]::Replace($t, 'import \{ ([^}]*) \} from "@/lib/format";', 'import { $1, one } from "@/lib/format";', 1)
  }
  [IO.File]::WriteAllText($p, $t, $utf8)
  "$f : " + ([regex]::Matches($t, 'one\(')).Count + ' remplacements'
}
