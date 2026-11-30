<script lang="ts">
	import Rechtsseite from '#lib/recht/Rechtsseite.svelte';
</script>

<Rechtsseite title="Datenschutzerklärung">
	<p class="hinweis">Vorlage, passend zum geplanten Shop (Cloudflare, Stripe, Druckpartner Gelato, eigener Server). Vor dem Verkaufsstart rechtlich prüfen lassen; nicht genutzte Dienste streichen.</p>

	<h2>1. Verantwortlicher</h2>
	<p><span class="ph">[Name, Anschrift, E-Mail – wie im Impressum]</span></p>

	<h2>2. Das Wichtigste in Kürze</h2>
	<ul>
		<li>Gestalten geht <b>ohne Konto</b>. Wir setzen <b>keine Cookies</b> und nutzen keine Werbedienste.</li>
		<li>Deine Gestaltung und dein Warenkorb werden <b>nur in deinem Browser</b> gespeichert, bis du bestellst.</li>
		<li>Bei einer Bestellung verarbeiten wir die Daten, die wir für Zahlung, Druck und Versand brauchen (Name, Lieferadresse, E-Mail, ggf. Telefon, deine Gestaltung).</li>
	</ul>

	<h2>3. Hosting und Auslieferung</h2>
	<p>Website, Shop-Schnittstelle und Kartendateien werden über Cloudflare (Cloudflare, Inc., USA; Datenübermittlung auf Grundlage des EU-US Data Privacy Framework bzw. Standardvertragsklauseln) ausgeliefert. Dabei werden technisch notwendige Daten (IP-Adresse, Zeitpunkt, abgerufene Datei) verarbeitet. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (sichere und schnelle Bereitstellung).</p>

	<h2>4. Anonyme Reichweiten- und Tempomessung</h2>
	<p>Wir nutzen Cloudflare Web Analytics, um zu sehen, wie viele Seiten aufgerufen werden und wie schnell sie laden. Dabei werden <b>keine Cookies</b> gesetzt und keine Profile gebildet; IP-Adressen werden nicht gespeichert. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO (Verbesserung der Website).</p>

	<h2>5. Karten, Ortssuche und Höhendaten</h2>
	<p>Für die Karte lädt dein Browser Kartenkacheln und Höhendaten; bei der Ortssuche wird dein Suchbegriff übermittelt. Soweit wir diese Daten selbst bereitstellen (eigene Kartendatei, eigene Ortssuche auf einem Server von <span class="ph">[Hetzner Online GmbH, Deutschland]</span>), bleiben sie bei uns. Für Orte außerhalb Deutschlands/Österreichs/der Schweiz werden Kartenkacheln von OpenFreeMap geladen, Höhendaten von AWS Open Data (s3.amazonaws.com), Luftbilder (nur Bayern) von der Bayerischen Vermessungsverwaltung. Dabei wird technisch bedingt deine IP-Adresse an den jeweiligen Anbieter übermittelt. Rechtsgrundlage: Art. 6 Abs. 1 lit. f DSGVO.</p>

	<h2>6. Bestellung und Zahlung</h2>
	<p>Die Zahlung wickelt Stripe ab (Stripe Payments Europe Ltd., Irland). Deine Zahlungsdaten gibst du direkt bei Stripe ein; wir erhalten sie nicht. Stripe übermittelt uns Name, E-Mail, Lieferadresse und ggf. Telefonnummer sowie den Zahlungsstatus. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung).</p>

	<h2>7. Druck und Versand</h2>
	<p>Gedruckt und versendet wird über unseren Druckpartner Gelato (Gelato AS, Norwegen – EWR). Dafür erhält er deine Gestaltung als Druckdatei, Name, Lieferadresse und ggf. Telefonnummer/E-Mail für den Versanddienstleister. Die Druckdatei wird auf unserem Server erzeugt und unter einer nicht erratbaren Adresse bereitgestellt. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.</p>

	<h2>7a. Bestätigungs-E-Mail</h2>
	<p>Nach der Bestellung schicken wir dir eine Bestätigung mit Bestellnummer, Posten, ggf. Gutschein-Codes und einem Link zum Bestellstatus. Der Versand läuft über <span class="ph">[Brevo (Sendinblue SAS, Frankreich – EU)]</span>; dafür werden deine E-Mail-Adresse und der Inhalt der Bestätigung übermittelt. Rechtsgrundlage: Art. 6 Abs. 1 lit. b DSGVO.</p>

	<h2>8. Speicherdauer</h2>
	<p>Bestell- und Rechnungsdaten bewahren wir so lange auf, wie es gesetzlich vorgeschrieben ist (handels- und steuerrechtlich bis zu 10 Jahre). Druckdateien löschen wir <span class="ph">[90 Tage]</span> nach der Lieferung.</p>

	<h2>9. Lokale Speicherung im Browser</h2>
	<p>Entwürfe („Meine Poster“), Warenkorb, deine letzten Bestellnummern und Programmdateien werden im lokalen Speicher deines Browsers abgelegt, damit du weitermachen kannst und die App schnell startet. Du kannst diese Daten jederzeit über die Browser-Einstellungen löschen. Rechtsgrundlage: § 25 Abs. 2 Nr. 2 TDDDG (unbedingt erforderlich für den gewünschten Dienst).</p>

	<h2>10. Teilen- und Geschenk-Links</h2>
	<p>Ein geteilter Link enthält deine Gestaltung (und ggf. deine Grußbotschaft) im Link selbst. Sie wird nicht auf unseren Servern gespeichert. Wer den Link hat, kann die Gestaltung sehen.</p>

	<h2>11. Deine Rechte</h2>
	<p>Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde (in Bayern: Bayerisches Landesamt für Datenschutzaufsicht, BayLDA).</p>

	<p><small>Stand: Entwurf, November 2026</small></p>
</Rechtsseite>
