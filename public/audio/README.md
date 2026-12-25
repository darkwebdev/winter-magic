# Audio

- `song.mp3` starts on the first touch and loops
- `sfx/<spell>.mp3` one for each mage spell
- `sfx/tree.mp3` for the tree, with its own `snow-shake`, `star-burst` and `gift-surprise`
- `sfx/princess-<reaction>.mp3` for her surprises that have their own sound; the others giggle
- `sfx/giggle.mp3`, `sfx/meow.mp3`, `sfx/aurora.mp3` play once per tap; `sfx/purr.mp3` loops while Tabby is stroked

The sound effects are original, synthesized by `tools/make_sfx.py`, except the meow: a real Siamese cat from
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Meow_of_a_Siamese_cat_-_freemaster2.wav) (CC0). To use a recording instead, replace the file under
the same name. Everything is optional: the build lists the files that exist, and the scene is silent for the rest.
Remove all tags from new files, and never include names or lyrics as text.
