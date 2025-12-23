# TODO - Intégration Module 
## Étape 1 : Copier le fichier
Copiez le fichier `webcapture\webcam-capture.js` dans l'assets du projet.
## Étape 2 : Importer le script
Ajoutez cette ligne dans le `<head>` ou à la fin du `<body>` de vos pages HTML :
```html
<script src="/chemin/vers/webcam-capture.js" defer></script>
```
## Étape 3 : Ajouter la balise
Repérez votre champ d'upload de fichier existant. Il doit avoir un id unique. Ajoutez la balise `<webcam-capture>` juste à côté.

### Code existant (exemple) :
```html
<label>Photo d'identité</label>
<input type="file" id="monInputPhoto" name="photo_visa">
```

### Code modifié :
```html
<label>Photo d'identité</label>
<div style="display: flex; gap: 10px; align-items: center;">
    <!-- Votre input original reste inchangé -->
    <input type="file" id="monInputPhoto" name="photo_visa">

    <!-- Ajoutez simplement ceci -->
    <webcam-capture target-input="monInputPhoto"></webcam-capture>
</div>
```
*L'attribut `target-input` doit correspondre exactement à l'`id` de votre input file.*