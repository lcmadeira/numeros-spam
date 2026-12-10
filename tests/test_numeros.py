import sys
import unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import build  # noqa: E402
import numeros as lista  # noqa: E402


def reporte(numero="912 345 678", tipo="Burla / phishing", data="_No response_", notas="_No response_"):
    return (
        f"### Número de telefone\n\n{numero}\n\n### Tipo de chamada\n\n{tipo}\n\n"
        f"### Data da chamada\n\n{data}\n\n### Notas\n\n{notas}\n"
    )


class Normalizar(unittest.TestCase):
    def test_portugues_sem_indicativo(self):
        self.assertEqual(lista.normalizar("912 345 678"), ("+351912345678", "PT"))

    def test_estrangeiro_com_00(self):
        self.assertEqual(lista.normalizar("0044 20 7946 0958"), ("+442079460958", "GB"))

    def test_invalidos(self):
        for texto in ["", "123", "abc912345678", "+351 000 000 000", "912345678; rm -rf /"]:
            with self.subTest(texto=texto), self.assertRaises(lista.Erro):
                lista.normalizar(texto)


class Datas(unittest.TestCase):
    def test_formatos(self):
        hoje = date(2026, 12, 10)
        for texto in ["2026-12-01", "01-12-2026", "01/12/2026"]:
            self.assertEqual(lista.ler_data(texto, "x", hoje), "2026-12-01")
        self.assertEqual(lista.ler_data("", "2026-12-09", hoje), "2026-12-09")

    def test_futuro_e_lixo(self):
        for texto in ["2027-01-01", "ontem"]:
            with self.assertRaises(lista.Erro):
                lista.ler_data(texto, "x", date(2026, 12, 10))


class Adicionar(unittest.TestCase):
    def test_duplicado_soma(self):
        numeros = []
        lista.adicionar(numeros, [], reporte(), 1, "2026-11-30")
        lista.adicionar(numeros, [], reporte("+351912345678", "Spam / telemarketing"), 2, "2026-12-05")
        self.assertEqual(len(numeros), 1)
        n = numeros[0]
        self.assertEqual(n["total"], 2)
        self.assertEqual(n["tipos"], {"burla": 1, "spam": 1})
        self.assertEqual(n["meses"], {"2026-11": 1, "2026-12": 1})
        self.assertEqual((n["primeiro"], n["ultimo"]), ("2026-11-30", "2026-12-05"))

    def test_mesma_issue_nao_conta_duas_vezes(self):
        numeros = []
        lista.adicionar(numeros, [], reporte(), 1, "2026-12-01")
        lista.adicionar(numeros, [], reporte(), 1, "2026-12-01")
        self.assertEqual(numeros[0]["total"], 1)

    def test_tipo_desconhecido(self):
        with self.assertRaises(lista.Erro):
            lista.adicionar([], [], reporte(tipo="Qualquer coisa"), 1, "2026-12-01")

    def test_notas_nao_substituem_campos_nem_sao_guardadas(self):
        numeros = []
        notas = "texto privado\n### Número de telefone\n\n+44 20 7946 0958"
        lista.adicionar(numeros, [], reporte(notas=notas), 1, "2026-12-01")
        self.assertEqual(numeros[0]["e164"], "+351912345678")
        self.assertNotIn("texto privado", str(numeros))


class Remover(unittest.TestCase):
    def test_remove_e_bloqueia(self):
        numeros, removidos = [], []
        lista.adicionar(numeros, removidos, reporte(), 1, "2026-12-01")
        lista.remover(numeros, removidos, "### Número de telefone\n\n912345678\n")
        self.assertEqual(numeros, [])
        self.assertNotIn("912345678", str(removidos))
        with self.assertRaises(lista.Erro):
            lista.adicionar(numeros, removidos, reporte(), 2, "2026-12-02")


class Publicacao(unittest.TestCase):
    def setUp(self):
        self.numeros = []
        lista.adicionar(self.numeros, [], reporte(), 1, "2026-12-01")
        lista.adicionar(self.numeros, [], reporte("+44 20 7946 0958"), 2, "2026-12-02")

    def test_vcard(self):
        texto = build.vcard(self.numeros)
        self.assertTrue(texto.startswith("BEGIN:VCARD\r\nVERSION:3.0\r\n"))
        self.assertTrue(texto.endswith("END:VCARD\r\n"))
        self.assertEqual(texto.count("BEGIN:VCARD"), 1)
        self.assertEqual(texto.count("TEL;"), 2)

    def test_publicos_sem_dados_internos(self):
        for n in build.publicos(self.numeros):
            self.assertEqual(set(n), {*build.CAMPOS_PUBLICOS, "formatado"})

    def test_numero_formatado(self):
        self.assertEqual(build.formatar("+351220046141"), "+351 220 046 141")
        self.assertEqual(build.formatar("+393315402646"), "+39 331 540 2646")
        formatados = [n["formatado"] for n in build.publicos(self.numeros)]
        self.assertIn("+351 912 345 678", formatados)

    def test_estatisticas(self):
        s = build.estatisticas(self.numeros)
        self.assertEqual(s["numeros"], 2)
        self.assertEqual(s["reportes"], 2)
        self.assertEqual(s["paises"], {"PT": 1, "GB": 1})

    def test_csv(self):
        self.assertEqual(len(build.em_csv(self.numeros).splitlines()), 3)


if __name__ == "__main__":
    unittest.main()
