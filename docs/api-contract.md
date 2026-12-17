# Contrat d'API frontend ↔ backend

Source de vérité : `lib/api/types.ts` (interface `Api`) et `domain/types.ts` (modèles). L'adaptateur HTTP est `lib/api/http.ts`, le transport `lib/api/client.ts`.

## Brancher le backend

1. Définir `NEXT_PUBLIC_API_URL` (ex. `https://api.exemple.com`, sans `/` final) : l'adaptateur `http` remplace le mock (`lib/api/index.ts`). Voir `.env.example`.
2. CORS : autoriser l'origine du frontend avec `Access-Control-Allow-Credentials: true` (les appels utilisent `credentials: "include"`).
3. Implémenter les routes ci-dessous. Aucun écran n'est à modifier : les composants passent par `modules/*` (services + hooks), jamais par `fetch`.

## Architecture côté frontend

| Couche | Rôle | Emplacement |
|---|---|---|
| Domaine | Règles métier pures (contrôle de stock, application d'un bordereau, écarts d'inventaire, droits) | `domain/` |
| API | Contrat `Api`, adaptateurs `mock` et `http`, erreurs typées `ApiError` | `lib/api/` |
| Services | Appels backend d'un module + règles de pré-contrôle | `modules/<module>/service.ts` |
| Hooks | Cache TanStack Query, invalidations (clés dans `modules/keys.ts`) | `modules/<module>/hooks.ts` |
| Stores | État client (Zustand) : session, recherches de bordereaux | `modules/<module>/store.ts` |

Modules : `auth`, `referentiels`, `stock`, `bordereaux`, `inventaires`. Les écrans importent depuis `@/modules`.

## Conventions

- JSON en UTF-8, dates `YYYY-MM-DD`, montants et quantités en nombres.
- Session : cookie `HttpOnly` posé par `POST /auth/login` (le frontend ne manipule aucun jeton). `proxy.ts` lit un cookie `xg_session` pour protéger les pages : le backend doit donc poser un cookie de ce nom (valeur quelconque non vide) en plus du cookie de session, ou `proxy.ts` doit être adapté.
- Erreurs : statut 4xx/5xx et corps `{ "message": "texte lisible", "code"?: "CODE_MACHINE", "details"?: any }`. Le `message` est affiché tel quel à l'utilisateur pour les 4xx. Un 401 hors connexion ramène à `/login`.
- Les quantités de stock sont en **pièces** ; une ligne de bordereau saisie en carton porte `coef` (30) et le backend calcule `quantite × coef`.
- Les contrôles sont refaits côté serveur (le frontend les anticipe seulement) : stock insuffisant, type interdit, nature d'article non autorisée, transitions d'état, droits.

## Routes

### Authentification
| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/auth/login` | `{ login, motDePasse }` | `Utilisateur` (sans mot de passe) ; 401 si refus |
| POST | `/auth/logout` | | 204 |
| GET | `/auth/me` | | `Utilisateur` ; 401 si aucune session |

### Référentiels
`name` ∈ `etablissements`, `depots`, `zones`, `familles`, `fournisseurs`, `articles`, `typesBordereau`, `naturesArticles`, `naturesTiers`.

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/referentiels/{name}` | | liste complète |
| PUT | `/referentiels/{name}` | liste complète (remplacement) | 204 |

Le PUT par liste complète est le comportement du mock. Pour un backend réel, préférer des routes unitaires : il suffira d'adapter `referentielsService.enregistrer` et `lib/api/http.ts`.

### Stock
| GET | `/stock/niveaux?depot=&article=` | | `StockLigne[]` (`{ depot, article, parEtat: {STOCK,EXPO,AVARIE,CASSE}, reserve }`) |
|---|---|---|---|

### Bordereaux
| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/bordereaux?` + critères | | `Bordereau[]` |
| GET | `/bordereaux/{id}` | | `Bordereau` |
| POST | `/bordereaux` | `BordereauDraft` | `Bordereau` (numéro attribué, stock mis à jour) ; 400 si refus métier |
| PUT | `/bordereaux/{id}` | `BordereauDraft` | `Bordereau` (mouvement précédent annulé puis réappliqué) |
| POST | `/bordereaux/{id}/annuler` | | `Bordereau` (mouvement inversé) |
| POST | `/bordereaux/{id}/cloturer` | | `Bordereau` |
| POST | `/bordereaux/{id}/dupliquer` | | `BordereauDraft` (non enregistré) |
| POST | `/bordereaux/{id}/transformer` | `{ type }` | `BordereauDraft` (non enregistré) |

Critères de recherche (`BordereauCriteres`) : `etablissement, type, depot, depotDest, dateDu, dateAu, numeroDu, numeroAu, numDoc, commentaire, fournisseur, article, etat`.

### Inventaires
| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/inventaires?depot=&statut=` | | `Inventaire[]` |
| GET | `/inventaires/{numero}` | | `Inventaire` |
| POST | `/inventaires/preparation` | `PreparationCriteres` | `Inventaire` |
| POST | `/inventaires/{numero}/releves` | `ReleveSaisie[]` | `Inventaire` |
| POST | `/inventaires/{numero}/mise-a-jour` | `{ mode: "THEORIQUES" \| "ZEROS" \| "ANNULER_VALIDATION" }` | `Inventaire` |
| POST | `/inventaires/{numero}/validation` | | `Inventaire` (stock ajusté) |
| DELETE | `/inventaires/{numero}` | | 204 (épuration) |
| POST | `/inventaires/express` | `{ numero?, etablissement, depot, date, commentaire?, lignes[] }` | `Inventaire` |
| DELETE | `/inventaires/express/{numero}` | | 204 |

Cycle de vie : `PREPARE → EN_RELEVE → MIS_A_JOUR → VALIDE → EPURE` (règles dans `domain/rules.ts`, `peutTransiterInventaire`). Un bordereau passe par `SAISIE`, `VALIDE`, `ANNULE`, `CLOTURE` (`peutTransiterBordereau`).

## Points à trancher avec le backend

- Numérotation : le mock utilise une séquence globale ; les types portent déjà `compteurBordereau` / `compteur` pour une numérotation par type.
- La validation d'un inventaire ne génère pas de bordereau de régularisation.
- Les champs de `TypeBordereau` non encore exploités (clés, masque d'édition, maj qté commande/réserve/prêt, statut, tarification, comptabilisation, natures de tiers) sont enregistrés mais sans effet métier.
- Le transfert entre dépôts est immédiat (pas de validation à l'arrivée).
