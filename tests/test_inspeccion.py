"""Pruebas del control de ingreso a bodega (escáner de peso, medidas y rayos X)."""

import unittest
from decimal import Decimal

from zyntra.inspeccion import ControlIngreso, Lectura, articulos_en

LECTURA = Lectura(peso_kg=Decimal("2"), alto_cm=Decimal(10), ancho_cm=Decimal(20), largo_cm=Decimal(30))


class TestControlIngreso(unittest.TestCase):
    def setUp(self):
        self.control = ControlIngreso()

    def test_paquete_sin_problemas_entra_con_la_lectura_del_escaner(self):
        inspeccion = self.control.inspeccionar("ESC-1", "Café de Marcala", LECTURA)
        self.assertTrue(inspeccion.aprobada)
        paquete = inspeccion.paquete(Decimal(500), fragil=True)
        self.assertEqual((paquete.peso_kg, paquete.largo_cm, paquete.contenido),
                         (Decimal("2"), Decimal(30), "Café de Marcala"))

    def test_la_declaracion_delata_articulos_sin_importar_tildes(self):
        self.assertEqual([a.nombre for a in articulos_en("Pólvora y una BATERÍA DE LITIO")],
                         ["Explosivos y pirotecnia", "Baterías de litio sueltas"])

    def test_no_confunde_palabras_que_solo_contienen_la_clave(self):
        # «arma» está dentro de «armario» y «farmacia», pero no son armas.
        self.assertEqual(articulos_en("Puerta de armario y productos de farmacia"), [])

    def test_los_rayos_x_detectan_lo_que_no_se_declaro(self):
        inspeccion = self.control.inspeccionar("ESC-2", "Ropa", LECTURA, ("Aerosoles",))
        self.assertTrue(inspeccion.aprobada, "un nombre desconocido no es un hallazgo")
        inspeccion = self.control.inspeccionar("ESC-3", "Ropa", LECTURA, ("Gases comprimidos y aerosoles",))
        self.assertFalse(inspeccion.aprobada)
        self.assertEqual(inspeccion.hallazgos[0].origen, "rayos X")

    def test_un_paquete_rechazado_no_puede_ingresar(self):
        inspeccion = self.control.inspeccionar("ESC-4", "Gasolina", LECTURA)
        with self.assertRaisesRegex(ValueError, "rechazado"):
            inspeccion.paquete()

    def test_limites_de_peso_y_tamano(self):
        pesado = Lectura(peso_kg=Decimal(80), alto_cm=Decimal(10), ancho_cm=Decimal(10), largo_cm=Decimal(160))
        hallazgos = self.control.inspeccionar("ESC-5", "Muebles", pesado).hallazgos
        self.assertEqual([h.origen for h in hallazgos], ["límites", "límites"])

    def test_hay_que_declarar_el_contenido(self):
        with self.assertRaisesRegex(ValueError, "declarar"):
            self.control.inspeccionar("ESC-6", "  ", LECTURA)

    def test_la_lectura_debe_ser_positiva(self):
        with self.assertRaises(ValueError):
            Lectura(peso_kg=Decimal(0), alto_cm=Decimal(1), ancho_cm=Decimal(1), largo_cm=Decimal(1))


if __name__ == "__main__":
    unittest.main()
