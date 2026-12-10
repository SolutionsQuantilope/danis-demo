# Danis – kit graphique du jeu

Ces images sont exactement ce que le jeu dessine aujourd'hui (versions « code » provisoires). Le designer peut les refaire en plus joli. Voir `apercu/planche-contact.png` (tout sur une page) et `apercu/scene-*.png` (le jeu en situation).

## Format à livrer
- **PNG transparent en x2** (ou SVG), un fichier par élément, **mêmes noms et mêmes proportions** que ceux de ce kit. Je m'occupe de les assembler en spritesheet/atlas WebP pour que le site reste léger.
- Les tailles indiquées sont en pixels « logiques » ; les PNG fournis font le double (x2). Le jeu s'affiche sur un cadre de **800 × 360** (logique) et s'adapte aux téléphones.
- Style libre, mais **art 100 % original** (rien de Nintendo/Mario). Couleurs de marque : violet `#592B89`, turquoise `#40BDBD` (voir `assets/logo.png`).

## Dossiers
| Dossier | Contenu | Notes |
|---|---|---|
| `01-fond` | ciel, soleil, nuage, mer, reflets, **3 calques qui défilent** | Les calques `calque-loin` (1500 px), `calque-bateaux` (900 px), `calque-proche` (1400 px) doivent **boucler sans couture** (bord gauche = bord droit). Ils défilent à des vitesses différentes (loin 0,18 / bateaux 0,35 / proche 0,55). Horizon de la mer : y = 236 ; le sol commence à y = 300 (il cache le bas des calques). |
| `02-decor` | Gorée, collines des Mamelles + phare + Monument de la Renaissance africaine, pirogues, Mosquée de la Divinité, baobab, palmier, sol, **boîte pâtisserie**, **boutique Danis** | Le sol se répète tous les 60 px. Sur la boutique, « DANIS » est à remplacer par le logo. La boîte garde l'espace central libre : la pâtisserie s'y affiche. |
| `03-personnage` | Chef : `idle`, `marche1`, `marche2`, `saut` + `chef_planche.png/json` | Dessiné **tourné vers la droite** (le miroir est automatique). Cadre 48 × 64, pieds au point (24, 58). On peut ajouter des images d'animation si le designer veut. |
| `04-patisseries` | 8 icônes (croissant, beignet, cupcake, part, cookie, tarte, flan, gâteau) | Aujourd'hui ce sont des emojis système. 64 × 64. Le catalogue est modifiable par la propriétaire, prévoir une icône générique en plus. |
| `05-interface` | étiquette de prix, badge compteur | Les boutons ◀ ▶ SAUT, le compteur en haut et « Voir ma commande » sont en HTML/CSS (voir `apercu/`). |

## Ce que le designer peut proposer en plus
Un titre/écran d'accueil du jeu, des animations (rebond de la boîte, étoiles quand on gagne une pâtisserie), un second décor, des sons.

Régénérer ce kit : `node tools/export-design-kit.mjs` (Chrome requis).
