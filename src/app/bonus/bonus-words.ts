import { Words } from '../services/language.service';

/** The bonus game's own words, fetched with it (app-routing.module.ts) and handed over as it opens. */
export type BonusKey =
  | 'bonus-title'
  | 'bonus-how'
  | 'bonus-start'
  | 'bonus-well-played'
  | 'bonus-points-won'
  | 'bonus-point-won'
  | 'bonus-done'
  | 'bonus-board'
  | 'jump-title'
  | 'jump-how'
  | 'jump-board'
  | 'jump-finished'
  | 'jump-hearts'
  | 'pong-hearts'
  | 'balloons-title'
  | 'balloons-how'
  | 'balloons-board'
  | 'balloons-hearts'
  | 'balloons-finished'
  | 'bonus-best'
  | 'bonus-new-best'
  | 'bonus-sums-right'
  | 'bonus-sum-right'
  | 'frog-title'
  | 'frog-how'
  | 'frog-ask'
  | 'frog-here'
  | 'frog-goes-here'
  | 'frog-finished'
  | 'frog-found'
  | 'frog-found-one'
  | 'frog-track'
  | 'frog-board'
  | 'frog-jump-how'
  | 'frog-jump-ask'
  | 'frog-jump-fewer';

export const BONUS_WORDS: Words<BonusKey> = {
  en: {
    'bonus-title': 'Ball game',
    'bonus-how': 'Slide the paddle to keep the ball up. Aim it at the answer to the sum for extra points!',
    'bonus-start': 'Start',
    'bonus-well-played': 'Well played!',
    'bonus-points-won': 'bonus points',
    'bonus-point-won': 'bonus point',
    'bonus-done': 'Carry on',
    'bonus-board': 'A ball bouncing above a paddle',
    'jump-title': 'Bounce ball',
    'jump-how': 'Tap to bounce: over the blocks on the ground, and up to the star with the answer to the sum. Stay low under the blocks in the air!',
    'jump-board': 'A ball rolling past blocks on the ground and in the air',
    'jump-finished': 'You reached the flag!',
    'balloons-title': 'Balloons',
    'balloons-how': 'Pop the balloon with the answer to the sum. Do not let three answers float away!',
    'balloons-board': 'Balloons floating up to be popped',
    'balloons-hearts': 'answers may still float away',
    'jump-hearts': 'bumps to spare',
    'pong-hearts': 'misses to spare',
    'balloons-finished': 'That was the last balloon!',
    'bonus-best': 'Best so far',
    'bonus-new-best': 'New best!',
    'bonus-sums-right': 'sums right',
    'bonus-sum-right': 'sum right',
    'frog-title': 'Frog Hop',
    'frog-how': 'Tap the line where the number goes. The frog hops there!',
    'frog-ask': 'Hop to {n}',
    'frog-here': 'This is {n}',
    'frog-goes-here': '{n} goes here',
    'frog-finished': 'Great hopping!',
    'frog-found': 'numbers found',
    'frog-found-one': 'number found',
    'frog-track': 'of 10 numbers',
    'frog-board': 'The number line with the frog',
    'frog-jump-how': 'Hop to the number with the buttons. Shortest way: a star!',
    'frog-jump-ask': 'Hop from {a} to {n}',
    'frog-jump-fewer': 'It can be done in {n} hops'
  },
  nl: {
    'bonus-title': 'Balspel',
    'bonus-how': 'Schuif het plankje en houd de bal hoog. Mik op het antwoord van de som voor extra punten!',
    'bonus-start': 'Start',
    'bonus-well-played': 'Goed gespeeld!',
    'bonus-points-won': 'bonuspunten',
    'bonus-point-won': 'bonuspunt',
    'bonus-done': 'Verder',
    'bonus-board': 'Een bal die boven een plankje stuitert',
    'jump-title': 'Springbal',
    'jump-how': 'Tik om te springen: over de blokken op de grond, en naar de ster met het antwoord van de som. Blijf laag onder de blokken in de lucht!',
    'jump-board': 'Een rollende bal langs blokken op de grond en in de lucht',
    'jump-finished': 'Je hebt de vlag gehaald!',
    'balloons-title': 'Ballonnen',
    'balloons-how': 'Knal de ballon met het antwoord van de som. Laat geen drie antwoorden wegvliegen!',
    'balloons-board': 'Ballonnen die omhoog zweven om te knallen',
    'balloons-hearts': 'antwoorden mogen nog wegvliegen',
    'jump-hearts': 'keer botsen mag nog',
    'pong-hearts': 'keer missen mag nog',
    'balloons-finished': 'Dat was de laatste ballon!',
    'bonus-best': 'Beste tot nu toe',
    'bonus-new-best': 'Nieuw record!',
    'bonus-sums-right': 'sommen goed',
    'bonus-sum-right': 'som goed',
    'frog-title': 'Kikkersprong',
    'frog-how': 'Tik op de lijn waar het getal hoort. De kikker springt erheen!',
    'frog-ask': 'Spring naar {n}',
    'frog-here': 'Hier is {n}',
    'frog-goes-here': '{n} hoort hier',
    'frog-finished': 'Goed gesprongen!',
    'frog-found': 'getallen gevonden',
    'frog-found-one': 'getal gevonden',
    'frog-track': 'van 10 getallen',
    'frog-board': 'De getallenlijn met de kikker',
    'frog-jump-how': 'Spring met de knoppen naar het getal. Kortste weg: een ster!',
    'frog-jump-ask': 'Spring van {a} naar {n}',
    'frog-jump-fewer': 'Het kan ook in {n} sprongen'
  },
  es: {
    'bonus-title': 'Juego de pelota',
    'bonus-how': 'Mueve la paleta para mantener la pelota arriba. ¡Apunta a la respuesta de la suma para ganar puntos extra!',
    'bonus-start': 'Empezar',
    'bonus-well-played': '¡Bien jugado!',
    'bonus-points-won': 'puntos extra',
    'bonus-point-won': 'punto extra',
    'bonus-done': 'Seguir',
    'bonus-board': 'Una pelota que rebota sobre una paleta',
    'jump-title': 'Pelota saltarina',
    'jump-how': 'Toca para saltar: sobre los bloques del suelo y hasta la estrella con la respuesta de la suma. ¡Quédate abajo bajo los bloques del aire!',
    'jump-board': 'Una pelota que rueda entre bloques en el suelo y en el aire',
    'jump-finished': '¡Llegaste a la bandera!',
    'balloons-title': 'Globos',
    'balloons-how': 'Revienta el globo con la respuesta de la suma. ¡Que no se escapen tres respuestas!',
    'balloons-board': 'Globos que suben para reventarlos',
    'balloons-hearts': 'respuestas pueden escaparse todavía',
    'jump-hearts': 'choques de sobra',
    'pong-hearts': 'fallos de sobra',
    'balloons-finished': '¡Era el último globo!',
    'bonus-best': 'Mejor hasta ahora',
    'bonus-new-best': '¡Nuevo récord!',
    'bonus-sums-right': 'sumas bien',
    'bonus-sum-right': 'suma bien',
    'frog-title': 'Salto de rana',
    'frog-how': 'Toca la recta donde va el número. ¡La rana salta allí!',
    'frog-ask': 'Salta al {n}',
    'frog-here': 'Aquí está el {n}',
    'frog-goes-here': 'El {n} va aquí',
    'frog-finished': '¡Buenos saltos!',
    'frog-found': 'números encontrados',
    'frog-found-one': 'número encontrado',
    'frog-track': 'de 10 números',
    'frog-board': 'La recta numérica con la rana',
    'frog-jump-how': 'Salta al número con los botones. Camino más corto: ¡estrella!',
    'frog-jump-ask': 'Salta del {a} al {n}',
    'frog-jump-fewer': 'También se puede en {n} saltos'
  }
};
