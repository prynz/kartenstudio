// Je Reiter die 10 größten Orte mit Beispielbild (für „Orte entdecken“ auf der Startseite).
// Erzeugt mit tools/seo/top_orte.mjs aus seo/alle-orte.js.
/** @type {Record<'de'|'at'|'by', {slug: string, name: string, region: string, einwohner: number}[]>} */
export const TOP_ORTE = {
	"de": [
		{
			"slug": "berlin",
			"name": "Berlin",
			"region": "Berlin",
			"einwohner": 3426354
		},
		{
			"slug": "hamburg",
			"name": "Hamburg",
			"region": "Hamburg",
			"einwohner": 1973896
		},
		{
			"slug": "muenchen",
			"name": "München",
			"region": "Oberbayern",
			"einwohner": 1505005
		},
		{
			"slug": "koeln",
			"name": "Köln",
			"region": "Nordrhein-Westfalen",
			"einwohner": 1024621
		},
		{
			"slug": "frankfurt-am-main",
			"name": "Frankfurt am Main",
			"region": "Hessen",
			"einwohner": 650000
		},
		{
			"slug": "duesseldorf",
			"name": "Düsseldorf",
			"region": "Nordrhein-Westfalen",
			"einwohner": 618685
		},
		{
			"slug": "stuttgart",
			"name": "Stuttgart",
			"region": "Baden-Württemberg",
			"einwohner": 612663
		},
		{
			"slug": "essen",
			"name": "Essen",
			"region": "Nordrhein-Westfalen",
			"einwohner": 593085
		},
		{
			"slug": "dortmund",
			"name": "Dortmund",
			"region": "Nordrhein-Westfalen",
			"einwohner": 588462
		},
		{
			"slug": "dresden",
			"name": "Dresden",
			"region": "Sachsen",
			"einwohner": 564904
		}
	],
	"at": [
		{
			"slug": "wien",
			"name": "Wien",
			"region": "Wien",
			"einwohner": 1691468
		},
		{
			"slug": "graz",
			"name": "Graz",
			"region": "Steiermark",
			"einwohner": 303270
		},
		{
			"slug": "linz",
			"name": "Linz",
			"region": "Oberösterreich",
			"einwohner": 214272
		},
		{
			"slug": "salzburg",
			"name": "Salzburg",
			"region": "Salzburg",
			"einwohner": 157834
		},
		{
			"slug": "klagenfurt-am-woerthersee",
			"name": "Klagenfurt am Wörthersee",
			"region": "Kärnten",
			"einwohner": 100316
		},
		{
			"slug": "villach",
			"name": "Villach",
			"region": "Kärnten",
			"einwohner": 58882
		},
		{
			"slug": "dornbirn",
			"name": "Dornbirn",
			"region": "Vorarlberg",
			"einwohner": 52252
		},
		{
			"slug": "wiener-neustadt",
			"name": "Wiener Neustadt",
			"region": "Niederösterreich",
			"einwohner": 50025
		}
	],
	"by": [
		{
			"slug": "muenchen",
			"name": "München",
			"region": "Oberbayern",
			"einwohner": 1505005
		},
		{
			"slug": "nuernberg",
			"name": "Nürnberg",
			"region": "Mittelfranken",
			"einwohner": 515543
		},
		{
			"slug": "augsburg",
			"name": "Augsburg",
			"region": "Schwaben",
			"einwohner": 301105
		},
		{
			"slug": "regensburg",
			"name": "Regensburg",
			"region": "Oberpfalz",
			"einwohner": 151389
		},
		{
			"slug": "wuerzburg",
			"name": "Würzburg",
			"region": "Unterfranken",
			"einwohner": 133731
		},
		{
			"slug": "fuerth",
			"name": "Fürth",
			"region": "Mittelfranken",
			"einwohner": 132036
		},
		{
			"slug": "ingolstadt",
			"name": "Ingolstadt",
			"region": "Oberbayern",
			"einwohner": 120658
		},
		{
			"slug": "erlangen",
			"name": "Erlangen",
			"region": "Mittelfranken",
			"einwohner": 102675
		},
		{
			"slug": "bayreuth",
			"name": "Bayreuth",
			"region": "Oberfranken",
			"einwohner": 72940
		},
		{
			"slug": "landshut",
			"name": "Landshut",
			"region": "Niederbayern",
			"einwohner": 71863
		}
	]
};
export const ANZAHL_ORTE = 782;
