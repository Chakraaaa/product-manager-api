# Product Manager API

API REST de gestion d’un catalogue avec Node.js, Express et MySQL. La lecture est publique. La création, la modification et la suppression nécessitent un jeton JWT.

## Installation locale avec Wamp

1. Démarrez le service MySQL dans Wamp. Le fichier `.env.example` utilise `127.0.0.1:3306`, la base `product_manager` et le compte local `root` avec un mot de passe vide. Adaptez ces valeurs à votre installation.
2. Ouvrez phpMyAdmin depuis Wamp, sélectionnez **Importer**, choisissez `schema.sql` et lancez l’import. Le script crée la base, les tables et les données de démonstration. Vous pouvez relancer l’import sans effacer les lignes existantes. Le produit de démonstration est inséré avec l’identifiant 1 si cet identifiant est libre.
3. Depuis la racine du projet, copiez le fichier de configuration et installez les dépendances.

   ```powershell
   Copy-Item .env.example .env
   npm ci
   ```

4. Générez un secret avec la commande ci-dessous et copiez sa sortie dans la valeur de `JWT_SECRET` dans `.env`. Ce fichier est ignoré par Git.

   ```powershell
   node -p "require('node:crypto').randomBytes(32).toString('hex')"
   ```

5. Lancez le serveur avec `npm start`. L’API écoute par défaut sur `http://localhost:3000`.

## Exemples Postman

Pour les requêtes avec corps, choisissez **Body → raw → JSON**.

1. Envoyez `POST http://localhost:3000/login` avec les identifiants fictifs réservés à la démonstration locale. La réponse `200` contient `{ "token": "…" }`. Dans les requêtes protégées, choisissez **Authorization → Bearer Token** et collez le jeton. Il expire après une heure.

   ```json
   {
     "username": "catalogue_orion",
     "password": "OrionDemo47!"
   }
   ```

2. Envoyez `GET http://localhost:3000/products` sans authentification. Sur une base fraîche, la liste contient le produit « Clavier Nebula X47 », au prix de 47,83 et avec 17 unités. `GET /products/1` renvoie ce produit et `GET /products?inStock=true` renvoie uniquement les produits dont la quantité est supérieure à zéro. Les lectures réussies renvoient `200`.
3. Envoyez `POST http://localhost:3000/products` avec le jeton et le corps ci-dessous. La réponse `201` contient le produit créé avec une quantité de 0. Notez son identifiant pour les étapes suivantes. Essayez aussi cette requête sans jeton pour obtenir `401`.

   ```json
   {
     "name": "Souris Orion",
     "description": "Souris filaire",
     "price": 29.90
   }
   ```

4. Envoyez `PUT http://localhost:3000/products/<id>` avec le jeton et le corps ci-dessous. Remplacez `<id>` par l’identifiant créé. Le serveur renvoie `200` avec le produit. Vous pouvez répéter la même requête et obtenir `200` à nouveau.

   ```json
   {
     "quantity": 3
   }
   ```

5. Envoyez `DELETE http://localhost:3000/products/<id>` avec le jeton. La réponse `204` a un corps vide. Une lecture du même identifiant renvoie ensuite `404`.

Le nom doit contenir de 1 à 255 caractères après suppression des espaces aux extrémités. Le prix doit être un nombre JSON strictement positif, avec au plus deux décimales et une valeur maximale de 99 999 999,99. La quantité est un entier compris entre 0 et 2 147 483 647. Si vous fournissez une description, elle doit être une chaîne. Au `POST`, omettre la description la laisse à `null`. Au `PUT`, les champs omis conservent leur valeur et le corps doit contenir au moins un champ produit valide. Les données invalides renvoient `400`. Un jeton manquant, invalide ou expiré renvoie `401` pour toute écriture.

Le catalogue numérique est prêt pour la mission Orion.
