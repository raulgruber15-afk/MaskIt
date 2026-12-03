"""Spanische Werte fuer die Vorlagen in `templates/es/` (seit 02.12.2026).

Einsatz: Spanischunterricht an Schweizer Schulen. In diesen Texten stehen
meistens **Schweizer** Personendaten (Lernende, Eltern, Lehrpersonen,
Adressen in der Schweiz), daneben Personen und Orte aus Spanien und
Lateinamerika (Austauschfamilien, Partnerschulen, Brieffreundschaften,
Sprachaufenthalte). Der Injektor zieht deshalb in spanischen Vorlagen nur
einen ANTEIL der Werte von hier (`ANTEIL`), den Rest wie immer aus den
Schweizer Nomenklaturen.

Warum eine eigene Liste und keine amtliche Quelle wie bei den Schweizer
Namen: das INE (Instituto Nacional de Estadística) veroeffentlicht die
haeufigsten Namen nur als Excel hinter einer Abfragemaske, und die
Arbeitsumgebung erreicht sie nicht. Die Listen hier sind von Hand
zusammengestellt, bewusst breit: Spanien (mit Katalonien, Galicien,
Baskenland) und Lateinamerika. Die Haltezone gilt auch hier, damit
messbar bleibt, ob das Modell die Form gelernt hat oder die Liste.

**Identifikatoren werden mit gueltigen Pruefziffern erzeugt** wie die
Schweizer: DNI und NIE mit dem Kontrollbuchstaben (Modulo 23), IBAN ES mit
Modulo 97. Ein Modell, das ungueltige Nummern lernt, lernt ein Muster,
das in echten Dokumenten nicht vorkommt.
"""

from __future__ import annotations

import hashlib
import random
import unicodedata

# ---------------------------------------------------------------------------
# Namen
# ---------------------------------------------------------------------------
# Spanische Nachnamen: die haeufigsten des Landes, dazu regionale und
# lateinamerikanische Formen. Gewicht grob nach Haeufigkeit (1-5).
APELLIDOS: dict[str, int] = {
    "García": 5, "Rodríguez": 5, "González": 5, "Fernández": 5, "López": 5,
    "Martínez": 5, "Sánchez": 5, "Pérez": 5, "Gómez": 4, "Martín": 4,
    "Jiménez": 4, "Hernández": 4, "Ruiz": 4, "Díaz": 4, "Moreno": 4,
    "Muñoz": 4, "Álvarez": 4, "Romero": 4, "Gutiérrez": 3, "Alonso": 3,
    "Navarro": 3, "Torres": 3, "Domínguez": 3, "Ramos": 3, "Vázquez": 3,
    "Ramírez": 3, "Gil": 3, "Serrano": 3, "Morales": 3, "Molina": 3,
    "Blanco": 3, "Suárez": 3, "Castro": 3, "Ortega": 3, "Delgado": 3,
    "Ortiz": 3, "Marín": 3, "Rubio": 3, "Núñez": 2, "Medina": 2,
    "Sanz": 2, "Castillo": 2, "Iglesias": 2, "Cortés": 2, "Garrido": 2,
    "Santos": 2, "Guerrero": 2, "Lozano": 2, "Cano": 2, "Cruz": 2,
    "Méndez": 2, "Flores": 2, "Prieto": 2, "Herrera": 2, "Peña": 2,
    "León": 2, "Márquez": 2, "Cabrera": 2, "Gallego": 2, "Calvo": 2,
    "Vidal": 2, "Campos": 2, "Reyes": 2, "Vega": 2, "Fuentes": 2,
    "Carrasco": 2, "Diez": 2, "Aguilar": 2, "Caballero": 2, "Nieto": 2,
    "Santana": 2, "Pascual": 2, "Herrero": 2, "Montero": 2, "Hidalgo": 2,
    "Giménez": 2, "Lorenzo": 2, "Ibáñez": 2, "Ferrer": 2, "Durán": 2,
    "Santiago": 2, "Benítez": 2, "Mora": 2, "Vicente": 2, "Arias": 2,
    "Carmona": 1, "Crespo": 1, "Román": 1, "Pastor": 1, "Soto": 1,
    "Sáez": 1, "Velasco": 1, "Moya": 1, "Soler": 1, "Parra": 1,
    "Esteban": 1, "Bravo": 1, "Gallardo": 1, "Rojas": 1, "Pardo": 1,
    "Merino": 1, "Franco": 1, "Espinosa": 1, "Izquierdo": 1, "Lara": 1,
    "Rivas": 1, "Silva": 1, "Rivera": 1, "Casado": 1, "Arroyo": 1,
    "Redondo": 1, "Camacho": 1, "Rey": 1, "Vera": 1, "Otero": 1,
    "Luque": 1, "Galán": 1, "Montes": 1, "Ríos": 1, "Sierra": 1,
    "Segura": 1, "Carrillo": 1, "Marcos": 1, "Marti": 1, "Soriano": 1,
    "Mendoza": 1, "Robles": 1, "Bermúdez": 1, "Valero": 1, "Toledo": 1,
    # Katalonien, Galicien, Baskenland, Asturien
    "Puig": 1, "Vilalta": 1, "Casals": 1, "Font": 1, "Roca": 1,
    "Pujol": 1, "Serra": 1, "Bosch": 1, "Castells": 1, "Riera": 1,
    "Ferreiro": 1, "Lamas": 1, "Barreiro": 1, "Outeiro": 1, "Varela": 1,
    "Rial": 1, "Seoane": 1, "Etxeberria": 1, "Goikoetxea": 1,
    "Aguirre": 1, "Urrutia": 1, "Zubizarreta": 1, "Larrañaga": 1,
    "Arrieta": 1, "Uriarte": 1, "Menéndez": 1, "Fernández de Castro": 1,
    "de la Fuente": 1, "del Río": 1, "de la Torre": 1, "de Miguel": 1,
    "San Martín": 1, "del Pino": 1,
    # Lateinamerika
    "Quispe": 1, "Mamani": 1, "Huamán": 1, "Chávez": 1, "Vargas": 1,
    "Rosales": 1, "Salazar": 1, "Villalobos": 1, "Cárdenas": 1,
    "Valencia": 1, "Zapata": 1, "Ospina": 1, "Restrepo": 1, "Arango": 1,
    "Pineda": 1, "Cifuentes": 1, "Bustos": 1, "Figueroa": 1,
    "Contreras": 1, "Espinoza": 1, "Paredes": 1, "Acosta": 1,
    "Benavides": 1, "Villanueva": 1, "Sepúlveda": 1, "Pizarro": 1,
    "Coronado": 1, "Echeverría": 1, "Galindo": 1, "Villegas": 1,
}

NOMBRES_F: dict[str, int] = {
    "María": 5, "Lucía": 4, "Carmen": 4, "Ana": 4, "Laura": 4, "Marta": 4,
    "Paula": 4, "Sofía": 4, "Elena": 3, "Isabel": 3, "Cristina": 3,
    "Sara": 3, "Andrea": 3, "Alba": 3, "Julia": 3, "Claudia": 3,
    "Irene": 3, "Carla": 3, "Raquel": 2, "Pilar": 2, "Rosa": 2,
    "Beatriz": 2, "Silvia": 2, "Patricia": 2, "Nuria": 2, "Teresa": 2,
    "Rocío": 2, "Natalia": 2, "Mercedes": 2, "Lorena": 2, "Inés": 2,
    "Noelia": 2, "Valeria": 2, "Daniela": 2, "Martina": 2, "Valentina": 2,
    "Ximena": 1, "Camila": 2, "Carolina": 2, "Gabriela": 2, "Alejandra": 2,
    "Mariana": 1, "Guadalupe": 1, "Montserrat": 1, "Begoña": 1,
    "Itziar": 1, "Ainhoa": 1, "Nerea": 1, "Maite": 1, "Aitana": 1,
    "Noa": 1, "Candela": 1, "Triana": 1, "Macarena": 1, "Consuelo": 1,
    "Dolores": 1, "Amparo": 1, "Remedios": 1, "Esperanza": 1,
    "Encarnación": 1, "Inmaculada": 1, "Concepción": 1, "Milagros": 1,
    "Yolanda": 1, "Montse": 1, "Mireia": 1, "Núria": 1, "Laia": 1,
    "Xiana": 1, "Uxía": 1, "Iria": 1, "Leire": 1, "Aroa": 1,
    "Lidia": 1, "Eva": 1, "Susana": 1, "Verónica": 1, "Fernanda": 1,
    "Florencia": 1, "Luciana": 1, "Antonella": 1, "Renata": 1,
    "Catalina": 1, "Josefina": 1, "Paloma": 1, "Estrella": 1,
    "María José": 2, "María del Carmen": 2, "María Jesús": 1,
    "María Ángeles": 1, "Ana Belén": 1, "María Luisa": 1, "Ana Isabel": 1,
    "María Teresa": 1, "Mari Carmen": 1, "Luz Marina": 1,
}

NOMBRES_M: dict[str, int] = {
    "Antonio": 5, "José": 5, "Manuel": 5, "Francisco": 4, "David": 4,
    "Juan": 4, "Javier": 4, "Daniel": 4, "Carlos": 4, "Alejandro": 4,
    "Miguel": 3, "Rafael": 3, "Pablo": 3, "Pedro": 3, "Sergio": 3,
    "Fernando": 3, "Jorge": 3, "Luis": 3, "Alberto": 3, "Álvaro": 3,
    "Diego": 3, "Adrián": 3, "Raúl": 2, "Enrique": 2, "Ramón": 2,
    "Vicente": 2, "Andrés": 2, "Joaquín": 2, "Ignacio": 2, "Rubén": 2,
    "Óscar": 2, "Hugo": 2, "Mario": 2, "Lucas": 2, "Mateo": 2,
    "Martín": 2, "Leo": 2, "Marcos": 2, "Iván": 2, "Gonzalo": 2,
    "Santiago": 2, "Sebastián": 2, "Nicolás": 2, "Emilio": 1,
    "Agustín": 1, "Tomás": 1, "Rodrigo": 1, "Eduardo": 1, "Guillermo": 1,
    "Jesús": 1, "Ángel": 1, "Salvador": 1, "Gregorio": 1, "Esteban": 1,
    "Jaume": 1, "Jordi": 1, "Pau": 1, "Oriol": 1, "Marc": 1, "Arnau": 1,
    "Xavier": 1, "Iker": 1, "Unai": 1, "Aitor": 1, "Asier": 1, "Ander": 1,
    "Xoán": 1, "Brais": 1, "Iago": 1, "Íñigo": 1, "Mikel": 1,
    "Bruno": 1, "Thiago": 1, "Matías": 1, "Benjamín": 1, "Emiliano": 1,
    "Facundo": 1, "Joaquín Andrés": 1, "Juan Carlos": 2, "José Luis": 2,
    "José Antonio": 2, "José Manuel": 2, "Juan José": 1,
    "Francisco Javier": 2, "Miguel Ángel": 2, "Juan Pablo": 1,
    "José María": 1, "Luis Miguel": 1,
}


# ---------------------------------------------------------------------------
# Orte und Adressen
# ---------------------------------------------------------------------------
# (Codigo postal, Ort). Die ersten zwei Ziffern sind die Provinz; die Paare
# sind echt, damit das Modell nie «08001 Sevilla» sieht (dieselbe Lehre wie
# bei PLZ und Ort in der Schweiz, siehe macros.yaml).
LOCALIDADES: list[tuple[str, str]] = [
    ("28013", "Madrid"), ("28004", "Madrid"), ("28010", "Madrid"),
    ("28045", "Madrid"), ("08001", "Barcelona"), ("08007", "Barcelona"),
    ("08025", "Barcelona"), ("41001", "Sevilla"), ("41003", "Sevilla"),
    ("46001", "Valencia"), ("46010", "Valencia"), ("29001", "Málaga"),
    ("29016", "Málaga"), ("50001", "Zaragoza"), ("48001", "Bilbao"),
    ("48009", "Bilbao"), ("15001", "A Coruña"), ("15701", "Santiago de Compostela"),
    ("18001", "Granada"), ("18009", "Granada"), ("37001", "Salamanca"),
    ("37008", "Salamanca"), ("33001", "Oviedo"), ("33201", "Gijón"),
    ("39001", "Santander"), ("47001", "Valladolid"), ("03001", "Alicante"),
    ("30001", "Murcia"), ("07001", "Palma"), ("35001", "Las Palmas de Gran Canaria"),
    ("38001", "Santa Cruz de Tenerife"), ("20001", "San Sebastián"),
    ("20003", "Donostia"), ("31001", "Pamplona"), ("10001", "Cáceres"),
    ("14001", "Córdoba"), ("11001", "Cádiz"), ("11402", "Jerez de la Frontera"),
    ("45001", "Toledo"), ("09001", "Burgos"), ("24001", "León"),
    ("36201", "Vigo"), ("26001", "Logroño"), ("22001", "Huesca"),
    ("44001", "Teruel"), ("02001", "Albacete"), ("13001", "Ciudad Real"),
    ("06001", "Badajoz"), ("21001", "Huelva"), ("23001", "Jaén"),
    ("04001", "Almería"), ("12001", "Castellón de la Plana"),
    ("43001", "Tarragona"), ("17001", "Girona"), ("25001", "Lleida"),
    ("01001", "Vitoria-Gasteiz"), ("40001", "Segovia"), ("05001", "Ávila"),
    ("16001", "Cuenca"), ("19001", "Guadalajara"), ("42001", "Soria"),
    ("34001", "Palencia"), ("49001", "Zamora"), ("32001", "Ourense"),
    ("27001", "Lugo"), ("36001", "Pontevedra"), ("08201", "Sabadell"),
    ("08221", "Terrassa"), ("28801", "Alcalá de Henares"),
    ("28901", "Getafe"), ("29601", "Marbella"), ("03501", "Benidorm"),
    ("07800", "Ibiza"), ("51001", "Ceuta"), ("52001", "Melilla"),
]

# Staedte in Lateinamerika: ohne Postleitzahl, nur als CITY.
CIUDADES_LATAM: list[str] = [
    "Buenos Aires", "Córdoba", "Rosario", "Mendoza", "Ciudad de México",
    "Guadalajara", "Monterrey", "Puebla", "Oaxaca", "Bogotá", "Medellín",
    "Cali", "Cartagena de Indias", "Lima", "Arequipa", "Cusco",
    "Santiago de Chile", "Valparaíso", "Montevideo", "Quito", "Guayaquil",
    "Cuenca", "La Paz", "Sucre", "Asunción", "Caracas", "La Habana",
    "San José", "Ciudad de Panamá", "Managua", "Tegucigalpa",
    "San Salvador", "Ciudad de Guatemala", "Santo Domingo", "San Juan",
]

# Strassenkoepfe und Namen. Kombiniert, nicht aufgezaehlt: «Calle Mayor»,
# «Avenida de la Constitución», «Carrer de Balmes». Der Kopf gehoert zur
# Strassenspanne, wie «-strasse» im Deutschen.
_VIA = {
    "Calle": 10, "C/": 4, "Avenida": 5, "Avda.": 2, "Paseo": 2,
    "Plaza": 2, "Camino": 1, "Ronda": 1, "Travesía": 1, "Carretera": 1,
}
_NOMBRE_VIA = [
    "Mayor", "Real", "Nueva", "Ancha", "del Carmen", "de Alcalá",
    "de la Constitución", "de España", "de Andalucía", "de América",
    "de la Libertad", "de Cervantes", "de Goya", "de Velázquez",
    "de San Vicente", "de Santa Ana", "de San Francisco", "de la Paz",
    "del Sol", "de la Iglesia", "de los Reyes Católicos", "de la Princesa",
    "de Serrano", "de Atocha", "de Gracia", "de la Castellana",
    "de Colón", "de Sevilla", "de Toledo", "de Valencia", "de Zaragoza",
    "del Mar", "de la Estación", "del Puerto", "de las Flores",
    "de Antonio Machado", "de Federico García Lorca", "de Rosalía de Castro",
    "de Blas Infante", "de Ramón y Cajal", "de Juan de Herrera",
    "del Doctor Fleming", "de Pablo Picasso", "de los Olivos",
    "de la Alameda", "de Gran Capitán", "de Pi i Margall",
    "de Simón Bolívar", "de las Américas", "del Pilar",
]
_FESTE_VIAS = [
    "Gran Vía", "La Rambla", "Rambla de Catalunya", "Carrer de Balmes",
    "Carrer de Mallorca", "Carrer del Comte d'Urgell", "Passeig de Gràcia",
    "Rúa do Franco", "Rúa Nova", "Kale Nagusia", "Calle Larios",
    "Calle Sierpes", "Puerta del Sol", "Avenida 9 de Julio",
    "Avenida Corrientes", "Paseo de la Reforma", "Carrera 7",
    "Avenida Larco", "Avenida Providencia", "Avenida 18 de Julio",
]


def _via(rng: random.Random) -> str:
    if rng.random() < 0.15:
        return rng.choice(_FESTE_VIAS)
    kopf = rng.choices(list(_VIA), weights=list(_VIA.values()), k=1)[0]
    name = rng.choice(_NOMBRE_VIA)
    # «C/ Mayor», aber «Calle de Alcalá» und «Calle Mayor».
    if kopf == "C/":
        name = name.removeprefix("de la ").removeprefix("de los ") \
            .removeprefix("de las ").removeprefix("del ").removeprefix("de ")
        return f"C/ {name}"
    return f"{kopf} {name}"


def _numero(rng: random.Random) -> str:
    """Hausnummer, oft mit Stockwerk und Tuer: «12, 3.º B» (Wohnung)."""
    n = str(rng.randint(1, 160))
    art = rng.random()
    if art < 0.45:
        return n
    if art < 0.75:
        return f"{n}, {rng.randint(1, 8)}.º {rng.choice('ABCDI')}"
    if art < 0.85:
        return f"{n}, {rng.choice(['bajo', 'entresuelo', 'ático'])}"
    if art < 0.93:
        return f"{n}, {rng.randint(1, 6)}.º {rng.choice(['izq.', 'dcha.'])}"
    return f"{n}, {rng.randint(1, 6)}-{rng.randint(1, 4)}"


def adresse(rng: random.Random) -> dict[str, str]:
    """Strasse, Nummer, Codigo postal und Ort aus EINEM Datensatz."""
    cp, ort = rng.choice(LOCALIDADES)
    return {"STREET": _via(rng), "BUILDINGNUM": _numero(rng),
            "ZIPCODE": cp, "CITY": ort}


# ---------------------------------------------------------------------------
# Organisationen
# ---------------------------------------------------------------------------
# Schulen und Institutionen, mit denen eine Schweizer Spanischklasse zu tun
# hat, dazu Firmen mit spanischer Rechtsform. Die Schweizer Schulen stehen
# hier OHNE Ortsnamen, wo der Ort ein eigener Slot sein kann.
_ORG_FEST = [
    "Instituto Cervantes", "Escuela Oficial de Idiomas",
    "Universidad de Salamanca", "Universidad Complutense de Madrid",
    "Universidad de Granada", "Universitat de Barcelona",
    "Universidad de Sevilla", "Universidad de Buenos Aires",
    "Universidad Nacional Autónoma de México", "Consulado General de España",
    "Embajada de España", "Consejería de Educación",
    "Agregaduría de Educación", "Oficina Española de Turismo",
    "Real Academia Española", "Cruz Roja Española", "Cáritas",
    "Renfe", "Iberia", "Vueling", "Correos", "Telefónica", "Movistar",
    "El Corte Inglés", "Mercadona", "Banco Santander", "BBVA", "CaixaBank",
    "Bankinter", "Sabadell", "Mapfre", "Inditex", "Zara",
    "Seguridad Social", "Agencia Tributaria", "Ayuntamiento de Madrid",
    "Ayuntamiento de Valencia", "Ajuntament de Barcelona",
    "Junta de Andalucía", "Xunta de Galicia", "Generalitat de Catalunya",
    "Gobierno Vasco", "Comunidad de Madrid", "Ministerio de Educación",
]
_ORG_KOPF = [
    "IES {}", "Instituto {}", "Colegio {}", "Colegio Público {}",
    "CEIP {}", "Escuela de Idiomas {}", "Academia {}", "Liceo {}",
    "Colegio Alemán {}", "Colegio Suizo de Madrid",
]
_ORG_NAME = [
    "Ramiro de Maeztu", "Miguel de Cervantes", "Antonio Machado",
    "Federico García Lorca", "Luis Vives", "San Isidro", "Santa Teresa",
    "Juan de la Cierva", "Ramón y Cajal", "Isabel la Católica",
    "Lope de Vega", "Rosalía de Castro", "Clara Campoamor",
    "María Moliner", "Gregorio Marañón", "Virgen del Pilar",
    "San José", "Nuestra Señora del Carmen", "Al-Ándalus", "Sorolla",
    "Don Quijote", "Mediterráneo", "La Salle", "Alborada", "Sol y Mar",
]
_FIRMA = [
    "Hermanos {} S.L.", "Construcciones {} S.A.", "{} y Asociados S.L.",
    "Talleres {} S.L.", "Distribuciones {} S.A.", "Viajes {} S.L.",
    "Inmobiliaria {} S.L.", "Transportes {} S.A.", "Bodegas {} S.L.",
    "Abogados {} S.L.P.", "Clínica Dental {}", "Autoescuela {}",
    "Panadería {}", "Restaurante Casa {}", "Hostal {}",
]


def organisation(rng: random.Random) -> str:
    art = rng.random()
    if art < 0.35:
        return rng.choice(_ORG_FEST)
    if art < 0.65:
        kopf = rng.choice(_ORG_KOPF)
        return kopf.format(rng.choice(_ORG_NAME)) if "{}" in kopf else kopf
    return rng.choice(_FIRMA).format(_weighted_choice(APELLIDOS, rng))


# ---------------------------------------------------------------------------
# Identifikatoren mit gueltiger Pruefziffer
# ---------------------------------------------------------------------------
from packs.ch.validators.checksums import DNI_LETRAS  # noqa: E402


def dni(rng: random.Random) -> str:
    """DNI: 8 Ziffern + Kontrollbuchstabe (Zahl modulo 23)."""
    n = rng.randint(1_000_000, 99_999_999)
    teil = f"{n:08d}"
    buchstabe = DNI_LETRAS[n % 23]
    return rng.choice([f"{teil}{buchstabe}", f"{teil}-{buchstabe}",
                       f"{teil}{buchstabe}", f"{teil} {buchstabe}"])


def nie(rng: random.Random) -> str:
    """NIE: X/Y/Z + 7 Ziffern + Kontrollbuchstabe; X=0, Y=1, Z=2."""
    vor = rng.choice("XYZ")
    n = rng.randint(0, 9_999_999)
    zahl = int(f"{'XYZ'.index(vor)}{n:07d}")
    return f"{vor}{n:07d}{DNI_LETRAS[zahl % 23]}"


def pasaporte(rng: random.Random) -> str:
    """Spanischer Pass: drei Buchstaben, sechs Ziffern (PAA123456)."""
    return ("PA" + rng.choice("ABCDEFGHJKLMN")
            + f"{rng.randint(0, 999_999):06d}")


def iban_es(rng: random.Random) -> str:
    """IBAN ES: 24 Zeichen, Modulo 97 (ISO 13616), in Vierergruppen."""
    bban = "".join(str(rng.randint(0, 9)) for _ in range(20))
    numerisch = bban + "1428" + "00"     # E=14, S=28
    pruef = 98 - int(numerisch) % 97
    iban = f"ES{pruef:02d}{bban}"
    if rng.random() < 0.2:
        return iban
    return " ".join(iban[i:i + 4] for i in range(0, len(iban), 4))


def telefon(rng: random.Random) -> str:
    """Spanische Nummern: Mobil 6xx/7xx, Festnetz 9xx (91 Madrid, 93 BCN)."""
    mobil = rng.random() < 0.7
    if mobil:
        a = f"{rng.choice('67')}{rng.randint(0, 99):02d}"
        b, c = f"{rng.randint(0, 999):03d}", f"{rng.randint(0, 999):03d}"
        form = rng.random()
        if form < 0.4:
            return f"+34 {a} {b} {c}"
        if form < 0.65:
            return f"{a} {b} {c}"
        if form < 0.8:
            return f"{a} {b[:2]} {b[2]}{c[0]} {c[1:]}"
        if form < 0.9:
            return f"+34{a}{b}{c}"
        return f"0034 {a} {b} {c}"
    vorwahl = rng.choice(["91", "93", "95", "96", "94", "98", "981", "976"])
    rest = "".join(str(rng.randint(0, 9)) for _ in range(9 - len(vorwahl)))
    nummer = vorwahl + rest
    if rng.random() < 0.5:
        return f"+34 {nummer[:3]} {nummer[3:6]} {nummer[6:]}"
    return f"{nummer[:2]} {nummer[2:5]} {nummer[5:7]} {nummer[7:]}"


# Lateinamerikanische Nummern fuer Brieffreundschaften und Austausch.
def telefon_latam(rng: random.Random) -> str:
    land, muster = rng.choice([
        ("+54 9 11", "{4} {4}"),      # Buenos Aires mobil
        ("+52 55", "{4} {4}"),        # Ciudad de México
        ("+57 3", "{2} {3} {4}"),     # Kolumbien mobil
        ("+51 9", "{2} {3} {3}"),     # Peru mobil
        ("+56 9", "{4} {4}"),         # Chile mobil
    ])
    teile = []
    for feld in muster.split():
        laenge = int(feld.strip("{}"))
        teile.append("".join(str(rng.randint(0, 9)) for _ in range(laenge)))
    return f"{land} {' '.join(teile)}"


def kennzeichen(rng: random.Random) -> str:
    """Spanisches Autokennzeichen seit 2000: 4 Ziffern + 3 Konsonanten."""
    return (f"{rng.randint(0, 9999):04d} "
            + "".join(rng.choice("BCDFGHJKLMNPRSTVWXYZ") for _ in range(3)))


# ---------------------------------------------------------------------------
# E-Mail
# ---------------------------------------------------------------------------
# Aus Namen gebaut, wie echte Adressen. Die Schweizer Schuldomaenen sind
# erfunden, folgen aber dem ueblichen Aufbau (Vorname.Nachname@schule.ch).
_DOMAIN_PRIVAT = ["gmail.com", "hotmail.com", "hotmail.es", "yahoo.es",
                  "outlook.com", "outlook.es", "gmx.ch", "bluewin.ch",
                  "icloud.com", "protonmail.ch", "sunrise.ch"]
_DOMAIN_SCHULE = ["ksbeispiel.ch", "gymnasium-muster.ch", "kanti-beispiel.ch",
                  "sek-beispiel.ch", "stud.ksbeispiel.ch", "edu.beispiel.ch",
                  "iesejemplo.es", "colegioejemplo.es", "educa.ejemplo.es",
                  "uni-ejemplo.es"]


def _ascii(wert: str) -> str:
    wert = (wert.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue")
            .replace("ñ", "n"))
    wert = unicodedata.normalize("NFKD", wert)
    return "".join(z for z in wert if z.isascii() and (z.isalnum() or z in ".-"))


def email(rng: random.Random, vorname: str | None = None,
          nachname: str | None = None) -> str:
    vorname = vorname or _weighted_choice(
        rng.choice([NOMBRES_F, NOMBRES_M]), rng)
    nachname = nachname or _weighted_choice(APELLIDOS, rng)
    v = _ascii(vorname.split()[0].lower())
    n = _ascii(nachname.split()[0].lower())
    lokal = rng.choice([f"{v}.{n}", f"{v}{n}", f"{v[0]}.{n}", f"{n}.{v}",
                        f"{v}.{n}{rng.randint(1, 99)}", f"{v}_{n}",
                        f"{v}{rng.randint(1990, 2012)}"])
    domain = rng.choice(_DOMAIN_SCHULE if rng.random() < 0.45
                        else _DOMAIN_PRIVAT)
    return f"{lokal}@{domain}"


# ---------------------------------------------------------------------------
# Ziehen
# ---------------------------------------------------------------------------
# Anteil der Werte aus dieser Datei in spanischen Vorlagen. Der Rest kommt aus
# den Schweizer Nomenklaturen: in einer Zuercher Spanischklasse heissen die
# meisten Lernenden nicht García. Ohne Schweizer Werte lernte das Modell
# «spanischer Text = spanischer Name» und uebersaehe Meier in einem Aufsatz.
ANTEIL = {
    "FULLNAME": 0.45,
    "GIVENNAME": 0.45,
    "ORG": 0.5,
    "PHONE": 0.4,
    "EMAIL": 1.0,       # aus Namen gebaut, Schweizer und spanische Domaenen
    "IDDOC": 0.6,
    "IBAN": 0.35,
    "PLATE": 0.3,
    "CITY": 0.15,       # einzelner Ort ausserhalb einer Adresse
    "ADRESSE": 0.35,    # ganze Adresse (Strasse, Nummer, CP, Ort)
}


def _haltezone(wert: str) -> bool:
    """Dieselbe Regel wie im Injektor: jeder zehnte Wert, ueber den Wert."""
    return int(hashlib.sha256(wert.encode("utf-8")).hexdigest()[:8], 16) % 10 == 0


def _weighted_choice(pool: dict[str, int], rng: random.Random,
                     zone: str | None = None) -> str:
    namen = list(pool)
    if zone in ("training", "halten"):
        halten = zone == "halten"
        gefiltert = [n for n in namen if _haltezone(n) == halten]
        namen = gefiltert or namen
    return rng.choices(namen, weights=[pool[n] for n in namen], k=1)[0]


def nachname(rng: random.Random, zone: str | None = None) -> str:
    """Spanisch traegt meist ZWEI Nachnamen: «García López». Eine Spanne."""
    erster = _weighted_choice(APELLIDOS, rng, zone)
    if rng.random() < 0.55:
        zweiter = _weighted_choice(APELLIDOS, rng, zone)
        if zweiter != erster:
            return f"{erster} {zweiter}" if rng.random() < 0.9 \
                else f"{erster}-{zweiter}"
    return erster


def vorname(rng: random.Random, zone: str | None = None) -> str:
    pool = NOMBRES_F if rng.random() < 0.5 else NOMBRES_M
    return _weighted_choice(pool, rng, zone)


def pick(tag: str, rng: random.Random, zone: str | None = None) -> str | None:
    """Einen spanischen Wert fuer `tag`, oder None (dann Schweizer Wert)."""
    if tag == "FULLNAME":
        return nachname(rng, zone)
    if tag == "GIVENNAME":
        return vorname(rng, zone)
    if tag == "ORG":
        return organisation(rng)
    if tag == "PHONE":
        return telefon(rng) if rng.random() < 0.8 else telefon_latam(rng)
    if tag == "EMAIL":
        return email(rng)
    if tag == "IDDOC":
        r = rng.random()
        return dni(rng) if r < 0.6 else (nie(rng) if r < 0.85 else pasaporte(rng))
    if tag == "IBAN":
        return iban_es(rng)
    if tag == "PLATE":
        return kennzeichen(rng)
    if tag == "CITY":
        if rng.random() < 0.6:
            return rng.choice(LOCALIDADES)[1]
        return rng.choice(CIUDADES_LATAM)
    return None

