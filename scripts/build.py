"""Gera em site/data/ os ficheiros que o site publica."""

import csv
import io

import phonenumbers

import numeros as lista

DESTINO = lista.RAIZ / "site" / "data"
CAMPOS_PUBLICOS = ("e164", "pais", "tipos", "total", "primeiro", "ultimo")


def formatar(e164):
    """+351220046141 -> +351 220 046 141, para se ler melhor no site."""
    if e164.startswith("+351") and len(e164) == 13:
        # Em Portugal lê-se de três em três.
        return f"+351 {e164[4:7]} {e164[7:10]} {e164[10:]}"
    return phonenumbers.format_number(
        phonenumbers.parse(e164), phonenumbers.PhoneNumberFormat.INTERNATIONAL
    )


def publicos(numeros):
    return [
        {**{c: n[c] for c in CAMPOS_PUBLICOS}, "formatado": formatar(n["e164"])}
        for n in numeros
    ]


def estatisticas(numeros):
    paises, tipos, meses = {}, {}, {}
    for n in numeros:
        paises[n["pais"]] = paises.get(n["pais"], 0) + n["total"]
        for tipo, vezes in n["tipos"].items():
            tipos[tipo] = tipos.get(tipo, 0) + vezes
        for mes, vezes in n["meses"].items():
            meses[mes] = meses.get(mes, 0) + vezes
    return {
        "numeros": len(numeros),
        "reportes": sum(n["total"] for n in numeros),
        "paises": paises,
        "tipos": tipos,
        "meses": dict(sorted(meses.items())),
    }


def vcard(numeros):
    """Um único contacto com todos os números, para bloquear de uma vez."""
    linhas = ["BEGIN:VCARD", "VERSION:3.0", "N:;SPAM (lista);;;", "FN:SPAM (lista)"]
    linhas += [f"TEL;TYPE=VOICE:{n['e164']}" for n in numeros]
    linhas.append("END:VCARD")
    return "\r\n".join(linhas) + "\r\n"


def em_csv(numeros):
    saida = io.StringIO()
    escritor = csv.writer(saida, lineterminator="\n")
    escritor.writerow(["numero", "pais", "total", *lista.TIPOS.values(), "primeiro", "ultimo"])
    for n in numeros:
        contagens = [n["tipos"].get(t, 0) for t in lista.TIPOS.values()]
        escritor.writerow([n["e164"], n["pais"], n["total"], *contagens, n["primeiro"], n["ultimo"]])
    return saida.getvalue()


def main():
    numeros = lista.carregar(lista.FICHEIRO_NUMEROS)
    DESTINO.mkdir(parents=True, exist_ok=True)
    lista.guardar(DESTINO / "numeros.json", publicos(numeros))
    lista.guardar(DESTINO / "stats.json", estatisticas(numeros))
    (DESTINO / "spam.vcf").write_bytes(vcard(numeros).encode("utf-8"))
    (DESTINO / "spam.csv").write_text(em_csv(numeros), encoding="utf-8")
    print(f"{len(numeros)} números gerados em {DESTINO}")


if __name__ == "__main__":
    main()
