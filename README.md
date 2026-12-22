# 🎞️ La CinémaTEK — Carnet de bord cinéma, séries & animés

**La CinémaTEK** est une application web progressive (PWA) gratuite, open source et 100 % hors-ligne conçue pour noter, organiser et conserver le souvenir de ses films, séries TV et animés.

Pensée sans compte, sans abonnement et sans aucun traqueur publicitaire, elle offre un espace personnel sobre, élégant et respectueux de la vie privée.

---

## ✨ Fonctionnalités principales

* **🎬 Trois univers dédiés** : Gestion séparée des **Films**, **Séries TV** et **Animés**, avec suivi précis des saisons et épisodes (`+1 ép.`).
* **✨ Pré-remplissage automatique via Wikipédia** : Recherche intelligente (avec gestion des homonymes) qui importe automatiquement l'année, le réalisateur/créateur, le genre et le lien vers la fiche Wikipédia.
* **✍️ Fiches complètes & Notes personnalisées** : Note sur 5 avec badges style festival, mots-clés, lieu/plateforme, analyse détaillée (scénario, mise en scène, musique) et citation marquante.
* **🍿 Watchlist & Roulette « Que regarder ? »** : Liste d'envies avec tirage au sort aléatoire et passage en un clic vers une fiche « Vu ».
* **📅 Frise chronologique & Top 10** : Statistiques annuelles, graphique mensuel des visionnages, genre préféré et filtre rapide des coups de cœur.
* **🎨 Confort & Accessibilité** : 10 camaïeux pastel, thème clair/sombre, mode *Confort visuel* (haut contraste + typographie agrandie) et synthèse vocale intégrée.

---

## 🔒 Éthique, Confidentialité & Sobriété numérique

* **100 % Local** : Toutes tes fiches, ta liste d'envies et ton profil restent stockés uniquement sur ton appareil (`localStorage`). Aucune donnée n'est envoyée sur un serveur.
* **Sobriété numérique** : Fonctionnement hors-ligne intégral (y compris la police éditoriale *Playfair Display*), zéro notification push et aucune requête inutile vers des serveurs tiers (hors recherche volontaire sur Wikipédia).
* **Sauvegarde libre** : Export et restauration complète en un clic au format `.json` (ou partage natif vers *Files* / *Google Drive*) et export tableau `.csv`.

---

## 📱 Installer l'application sur téléphone

1. Ouvre l'application depuis ton navigateur mobile : `https://github.io`
2. **Sur Android (Chrome)** : Appuie sur le menu `⋮` puis **« Installer l'application »** (ou *Ajouter à l'écran d'accueil*).
3. **Sur iPhone (Safari)** : Appuie sur **Partager** puis **« Sur l'écran d'accueil »**.

---

## 🛠️ Stack technique

* **HTML5 / CSS3 / JavaScript Vanilla** (zéro framework lourd, zéro dépendance).
* **PWA (Service Worker + Manifest)** avec stratégie *Network-First* et secours hors-ligne complet.
* **API MediaWiki & Wikidata** pour l'auto-complétion des fiches techniques.
