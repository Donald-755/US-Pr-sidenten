// Alle Präsidenten der Vereinigten Staaten.
// n = offizielle Nummer, pid = Personen-ID (Cleveland & Trump haben je zwei Nummern)
// Fakten enthalten bewusst NICHT den Namen des Präsidenten selbst (für das Quiz).
const PRESIDENTS = [
  { n: 1, pid: "washington", name: "George Washington", from: 1789, to: 1797, party: "Parteilos", facts: [
    "Erster Präsident – zweimal einstimmig vom Electoral College gewählt",
    "Begründete die Tradition, nach zwei Amtszeiten abzutreten (Farewell Address, 1796)",
    "Unterzeichnete den Residence Act 1790 – Grundlage für die Hauptstadt am Potomac",
    "Neutrality Proclamation 1793: USA bleiben im Krieg Frankreich vs. Großbritannien neutral"
  ]},
  { n: 2, pid: "jadams", name: "John Adams", from: 1797, to: 1801, party: "Federalist", facts: [
    "Erster Präsident, der im Weißen Haus wohnte (ab November 1800)",
    "Unterzeichnete die umstrittenen Alien and Sedition Acts (1798)",
    "Quasi-War mit Frankreich nach der XYZ-Affäre",
    "Ernannte John Marshall zum Chief Justice („Midnight Judges“)"
  ]},
  { n: 3, pid: "jefferson", name: "Thomas Jefferson", from: 1801, to: 1809, party: "Democratic-Republican", facts: [
    "Louisiana Purchase 1803 – verdoppelte die Fläche der USA",
    "Schickte die Lewis-and-Clark-Expedition in den Westen (1804–1806)",
    "Verbot der Einfuhr von Sklaven ab 1808",
    "Embargo Act 1807 gegen Großbritannien und Frankreich"
  ]},
  { n: 4, pid: "madison", name: "James Madison", from: 1809, to: 1817, party: "Democratic-Republican", facts: [
    "War of 1812 gegen Großbritannien",
    "1814 brannten britische Truppen das Weiße Haus und das Kapitol nieder",
    "Gilt als „Father of the Constitution“ und Autor der Bill of Rights",
    "Gründung der Second Bank of the United States (1816)"
  ]},
  { n: 5, pid: "monroe", name: "James Monroe", from: 1817, to: 1825, party: "Democratic-Republican", facts: [
    "Monroe-Doktrin 1823: keine europäische Einmischung in Amerika",
    "„Era of Good Feelings“ – kaum parteipolitischer Streit",
    "Missouri Compromise 1820",
    "Erwerb Floridas von Spanien (Adams-Onís-Vertrag, 1819)"
  ]},
  { n: 6, pid: "jqadams", name: "John Quincy Adams", from: 1825, to: 1829, party: "Democratic-Republican", facts: [
    "Sohn des 2. Präsidenten",
    "Vom Repräsentantenhaus gewählt – Gegner sprachen vom „Corrupt Bargain“",
    "„Tariff of Abominations“ 1828",
    "Nach der Präsidentschaft Abgeordneter und entschiedener Gegner der Sklaverei"
  ]},
  { n: 7, pid: "jackson", name: "Andrew Jackson", from: 1829, to: 1837, party: "Democratic", facts: [
    "Indian Removal Act 1830 → „Trail of Tears“",
    "„Bank War“ gegen die Second Bank of the United States",
    "Nullification Crisis mit South Carolina (1832–33)",
    "Erster Präsident der Demokratischen Partei – „Jacksonian Democracy“"
  ]},
  { n: 8, pid: "vanburen", name: "Martin Van Buren", from: 1837, to: 1841, party: "Democratic", facts: [
    "Erster Präsident, der bereits als US-Bürger geboren wurde",
    "Panic of 1837 – schwere Wirtschaftskrise kurz nach Amtsantritt",
    "Spitzname „Little Magician“; Mitbegründer der Demokratischen Partei"
  ]},
  { n: 9, pid: "whharrison", name: "William Henry Harrison", from: 1841, to: 1841, party: "Whig", facts: [
    "Kürzeste Amtszeit: starb nach nur 31 Tagen",
    "Hielt die längste Antrittsrede der Geschichte (fast 2 Stunden)",
    "Wahlkampf-Slogan „Tippecanoe and Tyler Too“",
    "Erster Präsident, der im Amt starb"
  ]},
  { n: 10, pid: "tyler", name: "John Tyler", from: 1841, to: 1845, party: "Whig", facts: [
    "Erster Vizepräsident, der nach dem Tod des Präsidenten nachrückte („His Accidency“)",
    "Wurde aus seiner eigenen Partei (Whigs) ausgeschlossen",
    "Unterzeichnete 1845 die Annexion von Texas"
  ]},
  { n: 11, pid: "polk", name: "James K. Polk", from: 1845, to: 1849, party: "Democratic", facts: [
    "Mexican-American War (1846–48): Kalifornien und der Südwesten fallen an die USA",
    "Oregon-Vertrag 1846 mit Großbritannien",
    "Verkörperte die Idee der „Manifest Destiny“",
    "Trat wie versprochen nach nur einer Amtszeit ab"
  ]},
  { n: 12, pid: "taylor", name: "Zachary Taylor", from: 1849, to: 1850, party: "Whig", facts: [
    "Kriegsheld aus dem Mexikanisch-Amerikanischen Krieg („Old Rough and Ready“)",
    "Starb nach nur 16 Monaten im Amt",
    "Lehnte die Ausweitung der Sklaverei in neue Gebiete ab"
  ]},
  { n: 13, pid: "fillmore", name: "Millard Fillmore", from: 1850, to: 1853, party: "Whig", facts: [
    "Compromise of 1850 inkl. des Fugitive Slave Act",
    "Schickte Commodore Perry nach Japan → Öffnung Japans",
    "Letzter Präsident der Whig Party"
  ]},
  { n: 14, pid: "pierce", name: "Franklin Pierce", from: 1853, to: 1857, party: "Democratic", facts: [
    "Kansas-Nebraska Act 1854 → „Bleeding Kansas“",
    "Gadsden Purchase 1853 (Teile von Arizona und New Mexico)",
    "Wurde von seiner eigenen Partei nicht wieder nominiert"
  ]},
  { n: 15, pid: "buchanan", name: "James Buchanan", from: 1857, to: 1861, party: "Democratic", facts: [
    "Einziger Präsident, der nie verheiratet war",
    "Dred-Scott-Urteil des Supreme Court 1857 – kurz nach Amtsantritt",
    "Ende 1860 beginnt die Sezession der Südstaaten"
  ]},
  { n: 16, pid: "lincoln", name: "Abraham Lincoln", from: 1861, to: 1865, party: "Republican", facts: [
    "Führte die Union durch den Civil War (1861–1865)",
    "Emancipation Proclamation 1863",
    "Gettysburg Address 1863",
    "Erster ermordeter Präsident (April 1865, Ford's Theatre)"
  ]},
  { n: 17, pid: "ajohnson", name: "Andrew Johnson", from: 1865, to: 1869, party: "National Union / Democratic", facts: [
    "Rückte nach Lincolns Ermordung nach",
    "Erster Präsident mit Impeachment (1868) – mit nur einer Stimme freigesprochen",
    "Kauf von Alaska von Russland 1867 („Seward's Folly“)",
    "13. Verfassungszusatz (Abschaffung der Sklaverei) tritt 1865 in Kraft"
  ]},
  { n: 18, pid: "grant", name: "Ulysses S. Grant", from: 1869, to: 1877, party: "Republican", facts: [
    "Zuvor Oberbefehlshaber der Unionsarmee im Bürgerkrieg",
    "Reconstruction: ging mit den Enforcement Acts gegen den Ku-Klux-Klan vor",
    "Yellowstone wird 1872 der erste Nationalpark der Welt",
    "Amtszeit überschattet von Korruptionsskandalen"
  ]},
  { n: 19, pid: "hayes", name: "Rutherford B. Hayes", from: 1877, to: 1881, party: "Republican", facts: [
    "Umstrittene Wahl 1876 – entschieden durch den Compromise of 1877",
    "Ende der Reconstruction: Abzug der Bundestruppen aus dem Süden",
    "Erstes Telefon im Weißen Haus"
  ]},
  { n: 20, pid: "garfield", name: "James A. Garfield", from: 1881, to: 1881, party: "Republican", facts: [
    "Nach 4 Monaten im Amt angeschossen, starb im September 1881",
    "Zweiter ermordeter Präsident",
    "Einziger Präsident, der direkt aus dem Repräsentantenhaus ins Amt gewählt wurde"
  ]},
  { n: 21, pid: "arthur", name: "Chester A. Arthur", from: 1881, to: 1885, party: "Republican", facts: [
    "Pendleton Civil Service Reform Act 1883: Beamte nach Leistung statt Patronage",
    "Unterzeichnete den Chinese Exclusion Act (1882)",
    "Rückte nach Garfields Tod nach"
  ]},
  { n: 22, pid: "cleveland", name: "Grover Cleveland", from: 1885, to: 1889, party: "Democratic", facts: [
    "Erste von zwei nicht aufeinanderfolgenden Amtszeiten",
    "Heiratete als einziger Präsident im Weißen Haus (1886)",
    "Weihte 1886 die Freiheitsstatue ein",
    "Interstate Commerce Act 1887"
  ]},
  { n: 23, pid: "bharrison", name: "Benjamin Harrison", from: 1889, to: 1893, party: "Republican", facts: [
    "Enkel des 9. Präsidenten",
    "Sherman Antitrust Act 1890",
    "Sechs neue Bundesstaaten aufgenommen, u. a. Washington, Idaho, Wyoming",
    "Elektrisches Licht wird im Weißen Haus installiert"
  ]},
  { n: 24, pid: "cleveland", name: "Grover Cleveland", from: 1893, to: 1897, party: "Democratic", facts: [
    "Zählt als 22. UND 24. Präsident",
    "Panic of 1893 – schwere Wirtschaftsdepression",
    "Setzte beim Pullman-Streik 1894 Bundestruppen ein"
  ]},
  { n: 25, pid: "mckinley", name: "William McKinley", from: 1897, to: 1901, party: "Republican", facts: [
    "Spanish-American War 1898: USA erhalten Puerto Rico, Guam und die Philippinen",
    "Annexion von Hawaii 1898",
    "Gold Standard Act 1900",
    "1901 in Buffalo ermordet"
  ]},
  { n: 26, pid: "troosevelt", name: "Theodore Roosevelt", from: 1901, to: 1909, party: "Republican", facts: [
    "Jüngster Präsident aller Zeiten (42 Jahre)",
    "„Trust Buster“ und „Square Deal“",
    "Startete den Bau des Panamakanals",
    "Friedensnobelpreis 1906 für die Vermittlung im Russisch-Japanischen Krieg"
  ]},
  { n: 27, pid: "taft", name: "William Howard Taft", from: 1909, to: 1913, party: "Republican", facts: [
    "Wurde später als einziger Ex-Präsident Chief Justice des Supreme Court",
    "„Dollar Diplomacy“ in der Außenpolitik",
    "16. Verfassungszusatz (Bundes-Einkommensteuer) 1913 ratifiziert"
  ]},
  { n: 28, pid: "wilson", name: "Woodrow Wilson", from: 1913, to: 1921, party: "Democratic", facts: [
    "Führte die USA 1917 in den Ersten Weltkrieg",
    "„Fourteen Points“ und Idee des Völkerbunds – Friedensnobelpreis 1919",
    "Gründung der Federal Reserve 1913",
    "19. Verfassungszusatz 1920: Frauenwahlrecht"
  ]},
  { n: 29, pid: "harding", name: "Warren G. Harding", from: 1921, to: 1923, party: "Republican", facts: [
    "Wahlkampf-Motto „Return to Normalcy“",
    "Teapot-Dome-Skandal",
    "Starb 1923 im Amt"
  ]},
  { n: 30, pid: "coolidge", name: "Calvin Coolidge", from: 1923, to: 1929, party: "Republican", facts: [
    "Spitzname „Silent Cal“",
    "Wirtschaftsboom der „Roaring Twenties“",
    "Indian Citizenship Act 1924",
    "Erste Antrittsrede, die im Radio übertragen wurde (1925)"
  ]},
  { n: 31, pid: "hoover", name: "Herbert Hoover", from: 1929, to: 1933, party: "Republican", facts: [
    "Börsencrash 1929 → Great Depression",
    "Elendssiedlungen wurden spöttisch nach ihm benannt („…villes“)",
    "Smoot-Hawley Tariff Act 1930",
    "Baubeginn eines riesigen Staudamms am Colorado River, der heute seinen Namen trägt"
  ]},
  { n: 32, pid: "froosevelt", name: "Franklin D. Roosevelt", from: 1933, to: 1945, party: "Democratic", facts: [
    "Einziger Präsident mit mehr als zwei Amtszeiten (viermal gewählt)",
    "New Deal gegen die Great Depression, Social Security Act 1935",
    "Führte die USA nach Pearl Harbor (1941) in den Zweiten Weltkrieg",
    "„Fireside Chats“ – Radioansprachen an die Nation"
  ]},
  { n: 33, pid: "truman", name: "Harry S. Truman", from: 1945, to: 1953, party: "Democratic", facts: [
    "Atombombenabwürfe auf Hiroshima und Nagasaki 1945",
    "Truman-Doktrin und Marshall Plan",
    "Berliner Luftbrücke 1948–49 und Gründung der NATO 1949",
    "Korea-Krieg ab 1950"
  ]},
  { n: 34, pid: "eisenhower", name: "Dwight D. Eisenhower", from: 1953, to: 1961, party: "Republican", facts: [
    "Zuvor Oberbefehlshaber der Alliierten im Zweiten Weltkrieg (D-Day)",
    "Interstate Highway System 1956",
    "Gründung der NASA 1958",
    "Schickte 1957 Truppen nach Little Rock zur Durchsetzung der Schulintegration"
  ]},
  { n: 35, pid: "kennedy", name: "John F. Kennedy", from: 1961, to: 1963, party: "Democratic", facts: [
    "Cuban Missile Crisis 1962",
    "„Ich bin ein Berliner“ – Rede in West-Berlin 1963",
    "Setzte das Ziel einer bemannten Mondlandung (Apollo-Programm)",
    "Im November 1963 in Dallas ermordet"
  ]},
  { n: 36, pid: "ljohnson", name: "Lyndon B. Johnson", from: 1963, to: 1969, party: "Democratic", facts: [
    "Civil Rights Act 1964 und Voting Rights Act 1965",
    "„Great Society“: Einführung von Medicare und Medicaid",
    "Eskalation des Vietnamkriegs"
  ]},
  { n: 37, pid: "nixon", name: "Richard Nixon", from: 1969, to: 1974, party: "Republican", facts: [
    "Einziger Präsident, der zurücktrat (Watergate-Skandal)",
    "Mondlandung von Apollo 11 im Juli 1969",
    "Historische Reise nach China 1972",
    "Gründung der Umweltbehörde EPA 1970"
  ]},
  { n: 38, pid: "ford", name: "Gerald Ford", from: 1974, to: 1977, party: "Republican", facts: [
    "Einziger Präsident, der nie zum Präsidenten oder Vizepräsidenten gewählt wurde",
    "Begnadigte seinen Vorgänger Nixon",
    "Fall Saigons 1975 – Ende des Vietnamkriegs"
  ]},
  { n: 39, pid: "carter", name: "Jimmy Carter", from: 1977, to: 1981, party: "Democratic", facts: [
    "Camp David Accords 1978 zwischen Ägypten und Israel",
    "Iran Hostage Crisis (1979–81)",
    "Friedensnobelpreis 2002 – nach der Präsidentschaft",
    "Ältester Präsident überhaupt: wurde 100 Jahre alt"
  ]},
  { n: 40, pid: "reagan", name: "Ronald Reagan", from: 1981, to: 1989, party: "Republican", facts: [
    "Wirtschaftspolitik „Reaganomics“",
    "„Mr. Gorbachev, tear down this wall!“ – Berlin 1987",
    "INF-Vertrag mit der Sowjetunion 1987",
    "Überlebte 1981 ein Attentat"
  ]},
  { n: 41, pid: "ghwbush", name: "George H. W. Bush", from: 1989, to: 1993, party: "Republican", facts: [
    "Ende des Kalten Kriegs, Mauerfall und deutsche Wiedervereinigung 1990",
    "Golfkrieg 1991 (Operation Desert Storm)",
    "Americans with Disabilities Act 1990",
    "„Read my lips: no new taxes“"
  ]},
  { n: 42, pid: "clinton", name: "Bill Clinton", from: 1993, to: 2001, party: "Democratic", facts: [
    "Freihandelsabkommen NAFTA tritt 1994 in Kraft",
    "Haushaltsüberschüsse Ende der 1990er Jahre",
    "Impeachment 1998 – vom Senat freigesprochen",
    "Dayton-Abkommen 1995 beendet den Bosnienkrieg"
  ]},
  { n: 43, pid: "gwbush", name: "George W. Bush", from: 2001, to: 2009, party: "Republican", facts: [
    "Terroranschläge vom 11. September 2001",
    "Kriege in Afghanistan (2001) und im Irak (2003)",
    "Gründung des Department of Homeland Security",
    "Wahl 2000 durch den Supreme Court entschieden (Bush v. Gore)"
  ]},
  { n: 44, pid: "obama", name: "Barack Obama", from: 2009, to: 2017, party: "Democratic", facts: [
    "Erster afroamerikanischer Präsident",
    "Gesundheitsreform Affordable Care Act 2010",
    "Friedensnobelpreis 2009",
    "Tötung von Osama bin Laden 2011"
  ]},
  { n: 45, pid: "trump", name: "Donald Trump", from: 2017, to: 2021, party: "Republican", facts: [
    "Erster Präsident ohne vorherige politische oder militärische Laufbahn",
    "Tax Cuts and Jobs Act 2017",
    "Zweimal impeached (2019 und 2021), beide Male freigesprochen",
    "COVID-19-Pandemie ab 2020, „Operation Warp Speed“"
  ]},
  { n: 46, pid: "biden", name: "Joe Biden", from: 2021, to: 2025, party: "Democratic", facts: [
    "Bipartisan Infrastructure Law 2021 und Inflation Reduction Act 2022",
    "Abzug der US-Truppen aus Afghanistan 2021",
    "Unterstützung der Ukraine nach der russischen Invasion 2022",
    "Zog sich 2024 aus dem Wahlkampf zurück – Kamala Harris übernahm"
  ]},
  { n: 47, pid: "trump", name: "Donald Trump", from: 2025, to: null, party: "Republican", facts: [
    "Zweiter Präsident mit zwei nicht aufeinanderfolgenden Amtszeiten (nach Cleveland)",
    "Bei Amtsantritt mit 78 Jahren der älteste Präsident",
    "Weitreichende Zölle (Tariffs), u. a. „Liberation Day“ im April 2025",
    "„One Big Beautiful Bill Act“ 2025"
  ]}
];

// Vizepräsidenten je Amtszeit (Nummer -> Liste). Leere Liste = Amt war unbesetzt.
const VPS = {
  1: ["John Adams"], 2: ["Thomas Jefferson"], 3: ["Aaron Burr", "George Clinton"],
  4: ["George Clinton", "Elbridge Gerry"], 5: ["Daniel D. Tompkins"], 6: ["John C. Calhoun"],
  7: ["John C. Calhoun", "Martin Van Buren"], 8: ["Richard M. Johnson"], 9: ["John Tyler"],
  10: [], 11: ["George M. Dallas"], 12: ["Millard Fillmore"], 13: [], 14: ["William R. King"],
  15: ["John C. Breckinridge"], 16: ["Hannibal Hamlin", "Andrew Johnson"], 17: [],
  18: ["Schuyler Colfax", "Henry Wilson"], 19: ["William A. Wheeler"], 20: ["Chester A. Arthur"],
  21: [], 22: ["Thomas A. Hendricks"], 23: ["Levi P. Morton"], 24: ["Adlai E. Stevenson"],
  25: ["Garret Hobart", "Theodore Roosevelt"], 26: ["Charles W. Fairbanks"], 27: ["James S. Sherman"],
  28: ["Thomas R. Marshall"], 29: ["Calvin Coolidge"], 30: ["Charles G. Dawes"], 31: ["Charles Curtis"],
  32: ["John Nance Garner", "Henry A. Wallace", "Harry S. Truman"], 33: ["Alben W. Barkley"],
  34: ["Richard Nixon"], 35: ["Lyndon B. Johnson"], 36: ["Hubert Humphrey"],
  37: ["Spiro Agnew", "Gerald Ford"], 38: ["Nelson Rockefeller"], 39: ["Walter Mondale"],
  40: ["George H. W. Bush"], 41: ["Dan Quayle"], 42: ["Al Gore"], 43: ["Dick Cheney"],
  44: ["Joe Biden"], 45: ["Mike Pence"], 46: ["Kamala Harris"], 47: ["JD Vance"]
};

// Wichtige Ereignisse für den Zeitstrahl
const EVENTS = [
  { y: 1776, t: "Unabhängigkeitserklärung (Declaration of Independence)" },
  { y: 1787, t: "Verfassung (Constitution) in Philadelphia unterzeichnet" },
  { y: 1791, t: "Bill of Rights – die ersten 10 Verfassungszusätze" },
  { y: 1803, t: "Louisiana Purchase" },
  { y: 1812, t: "War of 1812 gegen Großbritannien (bis 1815)" },
  { y: 1823, t: "Monroe-Doktrin" },
  { y: 1830, t: "Indian Removal Act → Trail of Tears" },
  { y: 1846, t: "Mexican-American War (bis 1848)" },
  { y: 1848, t: "Goldrausch in Kalifornien" },
  { y: 1861, t: "Beginn des Civil War (bis 1865)" },
  { y: 1863, t: "Emancipation Proclamation & Gettysburg" },
  { y: 1865, t: "13. Zusatz: Sklaverei abgeschafft" },
  { y: 1869, t: "Transkontinentale Eisenbahn fertiggestellt" },
  { y: 1898, t: "Spanish-American War" },
  { y: 1914, t: "Panamakanal eröffnet" },
  { y: 1917, t: "Kriegseintritt im Ersten Weltkrieg" },
  { y: 1920, t: "19. Zusatz: Frauenwahlrecht" },
  { y: 1929, t: "Börsencrash – Beginn der Great Depression" },
  { y: 1941, t: "Pearl Harbor – Eintritt in den Zweiten Weltkrieg" },
  { y: 1945, t: "Ende des Zweiten Weltkriegs" },
  { y: 1948, t: "Berliner Luftbrücke (bis 1949)" },
  { y: 1950, t: "Korea-Krieg (bis 1953)" },
  { y: 1962, t: "Kubakrise" },
  { y: 1964, t: "Civil Rights Act" },
  { y: 1969, t: "Mondlandung (Apollo 11)" },
  { y: 1974, t: "Watergate – erster Rücktritt eines Präsidenten" },
  { y: 1975, t: "Fall Saigons – Ende des Vietnamkriegs" },
  { y: 1989, t: "Fall der Berliner Mauer" },
  { y: 1991, t: "Golfkrieg & Ende der Sowjetunion" },
  { y: 2001, t: "Anschläge vom 11. September" },
  { y: 2008, t: "Weltfinanzkrise" },
  { y: 2020, t: "COVID-19-Pandemie" }
];

// Alter bei Amtsantritt (je Amtszeit, in Jahren)
const AGES = { 1:57, 2:61, 3:57, 4:57, 5:58, 6:57, 7:61, 8:54, 9:68, 10:51, 11:49, 12:64, 13:50, 14:48, 15:65, 16:52,
  17:56, 18:46, 19:54, 20:49, 21:51, 22:47, 23:55, 24:55, 25:54, 26:42, 27:51, 28:56, 29:55, 30:51, 31:54, 32:51,
  33:60, 34:62, 35:43, 36:55, 37:56, 38:61, 39:52, 40:69, 41:64, 42:46, 43:54, 44:47, 45:70, 46:78, 47:78 };

// Geburts-Bundesstaat je Person
const BIRTHSTATE = { washington:"Virginia", jadams:"Massachusetts", jefferson:"Virginia", madison:"Virginia", monroe:"Virginia",
  jqadams:"Massachusetts", jackson:"South Carolina", vanburen:"New York", whharrison:"Virginia", tyler:"Virginia",
  polk:"North Carolina", taylor:"Virginia", fillmore:"New York", pierce:"New Hampshire", buchanan:"Pennsylvania",
  lincoln:"Kentucky", ajohnson:"North Carolina", grant:"Ohio", hayes:"Ohio", garfield:"Ohio", arthur:"Vermont",
  cleveland:"New Jersey", bharrison:"Ohio", mckinley:"Ohio", troosevelt:"New York", taft:"Ohio", wilson:"Virginia",
  harding:"Ohio", coolidge:"Vermont", hoover:"Iowa", froosevelt:"New York", truman:"Missouri", eisenhower:"Texas",
  kennedy:"Massachusetts", ljohnson:"Texas", nixon:"California", ford:"Nebraska", carter:"Georgia", reagan:"Illinois",
  ghwbush:"Massachusetts", clinton:"Arkansas", gwbush:"Connecticut", obama:"Hawaii", trump:"New York", biden:"Pennsylvania" };

// Taufname, wo er vom bekannten Vornamen abweicht
const GIVEN = { grant:"Hiram", cleveland:"Stephen", wilson:"Thomas", coolidge:"John", eisenhower:"David",
  carter:"James", clinton:"William", biden:"Joseph" };
