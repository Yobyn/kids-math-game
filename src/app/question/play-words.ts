import { Words } from '../services/language.service';

/**
 * The round's and its result's own words, fetched with them rather than in the first load (app-routing.module.ts).
 * Each screen that shows one of them hands them to the service as it opens
 * (`extend`, first thing in its constructor).
 */
export type PlayKey =
  | 'praise-3'
  | 'praise-2'
  | 'praise-1'
  | 'praise-0'
  | 'keep-progress-title'
  | 'keep-progress-body'
  | 'create-account'
  | 'not-now'
  | 'level-up'
  | 'unlocked'
  | 'event-earned'
  | 'put-it-on'
  | 'new-best'
  | 'one-way'
  | 'easier-ask'
  | 'easier-yes'
  | 'easier-no'
  | 'welcome-back'
  | 'resume-start-again'
  | 'answer-is'
  | 'good-try'
  | 'answer-right'
  | 'right-1'
  | 'right-2'
  | 'right-3'
  | 'right-4'
  | 'question'
  | 'of'
  | 'score'
  | 'try-again'
  | 'streak'
  | 'bonus-points'
  | 'bonus-game'
  | 'bonus-jump'
  | 'bonus-balloons'
  | 'bonus-frog'
  | 'check'
  | 'next'
  | 'money-total'
  | 'money-change'
  | 'money-count'
  | 'clock-ask'
  | 'clock-face'
  | 'line-ask'
  | 'line-label'
  | 'clock-set-ask'
  | 'clock-set-hint'
  | 'clock-big-hand'
  | 'clock-small-hand'
  | 'line-place-ask'
  | 'line-place-hint'
  | 'money-make'
  | 'money-pick'
  | 'money-purse'
  | 'money-tray'
  | 'money-so-far'
  | 'money-take-back'
  | 'money-and'
  | 'total'
  | 'sum-double'
  | 'sum-half'
  | 'sum-part-of'
  | 'sum-or'
  | 'sum-remainder'
  | 'unit-hours'
  | 'unit-minutes'
  | 'round-tens'
  | 'round-hundreds'
  | 'round-thousands'
  | 'sum-area'
  | 'sum-packs'
  | 'sum-cost'
  | 'sum-discount'
  | 'sum-scale'
  | 'sum-mean'
  | 'sum-minutes-between'
  | 'sum-degrees-between'
  | 'sum-per-hour'
  | 'sum-volume'
  | 'round-one-decimal'
  | 'sum-hypotenuse'
  | 'sum-triangle'
  | 'sum-largest-x'
  | 'sum-total-factor'
  | 'play-again'
  // Read by a screen reader only, never shown: the keypad's group and the keys that are not digits,
  // and the result's stars, which were English in every language (2026-12-08)
  | 'keypad'
  | 'key-delete'
  | 'key-minus'
  | 'key-point'
  | 'key-comma'
  | 'stars-of-three';

export const PLAY_WORDS: Words<PlayKey> = {
  en: {
    'praise-3': 'Brilliant work!',
    'praise-2': 'Great work!',
    'praise-1': 'Good work — keep going!',
    'praise-0': 'You kept going — that counts!',
    'keep-progress-title': 'Want to keep your scores?',
    'keep-progress-body': 'Right now they are only on this device. With an account they are yours on any phone or tablet you sign in on.',
    'create-account': 'Create an account',
    'not-now': 'Not now',
    'level-up': 'Level up!',
    'unlocked': 'You unlocked the',
    'event-earned': 'You were here for the event! You earned the',
    'put-it-on': 'Put it on',
    'new-best': 'Your best round yet!',
    'one-way': 'One way to do it:',
    'easier-ask': 'Would you like the rest a bit easier?',
    'easier-yes': 'Yes, easier',
    'easier-no': 'No, keep going',
    'welcome-back': 'Welcome back!',
    'resume-start-again': 'Start again',
    'answer-is': 'The answer is',
    // Said on a line of its own under the answer (2026-12-06); the no-break spaces here and in nl and es keep
    // the dash off a line's start and "you'll get", "¡Buen intento", "la próxima" in one piece
    'good-try': "Good try\u00a0— you'll\u00a0get the next one!",
    'answer-right': 'answer right',
    'right-1': 'Spot on!',
    'right-2': "That's right!",
    'right-3': 'Exactly right!',
    'right-4': 'Well worked out!',
    'question': 'Question',
    'of': 'of',
    'score': 'Score',
    'try-again': 'Not quite right, try one more time! ',
    'streak': 'Streak',
    'bonus-points': 'bonus points',
    'bonus-game': 'Ball game',
    'bonus-jump': 'Bounce ball',
    'bonus-balloons': 'Balloons',
    'bonus-frog': 'Frog Hop',
    'check': 'Check Answer',
    'next': 'Next Question',
    'money-total': 'You buy a toy for {first} and a book for {second}. How much altogether?',
    'money-change': 'A toy costs {price}. You pay with {paid}. How much change do you get?',
    'money-count': 'How much money is this?',
    'clock-ask': 'What time is it?',
    'clock-face': 'A clock',
    'line-ask': 'Which number goes at the arrow?',
    'line-label': 'A number line',
    'clock-set-ask': 'Set the clock to {time}.',
    'clock-set-hint': 'Drag the hands.',
    'clock-big-hand': 'The long hand',
    'clock-small-hand': 'The short hand',
    'line-place-ask': 'Where does {n} go?',
    'line-place-hint': 'Tap or drag the arrow.',
    'money-make': 'How many {coin} coins make {target}?',
    'money-pick': 'Put down coins to make {target}.',
    'money-purse': 'Your coins',
    'money-tray': 'Coins you can use',
    'money-so-far': 'So far',
    'money-take-back': 'Take back',
    'money-and': 'and',
    'total': 'Total',
    'play-again': 'Play again',
    'sum-double': 'double',
    'sum-half': 'half of',
    'sum-part-of': 'of',
    'sum-or': 'or',
    'sum-remainder': 'r',
    'unit-hours': 'hours',
    'unit-minutes': 'minutes',
    'round-tens': 'Round to the nearest ten',
    'round-hundreds': 'Round to the nearest hundred',
    'round-thousands': 'Round to the nearest thousand',
    'sum-area': 'Area of the rectangle',
    'sum-packs': 'packs',
    'sum-cost': 'cost',
    'sum-discount': 'off: what do you pay?',
    'sum-scale': 'Scale',
    'sum-mean': 'What is the mean?',
    'sum-minutes-between': 'How many minutes?',
    'sum-degrees-between': 'How many degrees apart?',
    'sum-per-hour': 'per hour',
    'sum-volume': 'Volume in cm³',
    'round-one-decimal': 'Round to 1 decimal place',
    'sum-hypotenuse': 'Right-angled triangle: the long side?',
    'sum-triangle': 'Area of the triangle',
    'sum-largest-x': 'largest x =',
    'sum-total-factor': 'The growth factor in all?',
    'keypad': 'Number pad',
    'key-delete': 'delete',
    'key-minus': 'minus',
    'key-point': 'point',
    'key-comma': 'comma',
    'stars-of-three': '{stars} of 3 stars'
  },
  nl: {
    'praise-3': 'Knap gewerkt!',
    'praise-2': 'Goed gewerkt!',
    'praise-1': 'Goed bezig — ga zo door!',
    'praise-0': 'Je bent blijven doorgaan — dat telt!',
    'keep-progress-title': 'Wil je je scores bewaren?',
    'keep-progress-body': 'Nu staan ze alleen op dit apparaat. Met een account zijn ze van jou op elke telefoon of tablet waarop je inlogt.',
    'create-account': 'Account aanmaken',
    'not-now': 'Niet nu',
    'level-up': 'Niveau omhoog!',
    'unlocked': 'Je hebt verdiend:',
    'event-earned': 'Je was erbij! Je hebt verdiend:',
    'put-it-on': 'Doe het aan',
    'new-best': 'Je beste ronde tot nu toe!',
    'one-way': 'Zo kan het ook:',
    'easier-ask': 'Wil je de rest wat makkelijker?',
    'easier-yes': 'Ja, makkelijker',
    'easier-no': 'Nee, ga door',
    'welcome-back': 'Welkom terug!',
    'resume-start-again': 'Opnieuw beginnen',
    'answer-is': 'Het antwoord is',
    'good-try': 'Goed geprobeerd\u00a0— de volgende lukt je!',
    'answer-right': 'goed antwoord',
    'right-1': 'Goed gerekend!',
    'right-2': 'Klopt helemaal!',
    'right-3': 'Precies goed!',
    'right-4': 'Dat is het!',
    'question': 'Vraag',
    'of': 'van',
    'score': 'Score',
    'try-again': 'Niet helemaal goed, probeer nog een keer! ',
    'streak': 'Streak',
    'bonus-points': 'bonus punten',
    'bonus-game': 'Balspel',
    'bonus-jump': 'Springbal',
    'bonus-balloons': 'Ballonnen',
    'bonus-frog': 'Kikkersprong',
    'check': 'Controleer antwoord',
    'next': 'Volgende vraag',
    'money-total': 'Je koopt speelgoed voor {first} en een boek voor {second}. Hoeveel is dat samen?',
    'money-change': 'Speelgoed kost {price}. Je betaalt met {paid}. Hoeveel krijg je terug?',
    'money-count': 'Hoeveel geld is dit?',
    'clock-ask': 'Hoe laat is het?',
    'clock-face': 'Een klok',
    'line-ask': 'Welk getal hoort bij de pijl?',
    'line-label': 'Een getallenlijn',
    'clock-set-ask': 'Zet de klok op {time}.',
    'clock-set-hint': 'Sleep de wijzers.',
    'clock-big-hand': 'De grote wijzer',
    'clock-small-hand': 'De kleine wijzer',
    'line-place-ask': 'Waar hoort {n}?',
    'line-place-hint': 'Tik of sleep de pijl.',
    'money-make': 'Hoeveel munten van {coin} maken {target}?',
    'money-pick': 'Leg munten neer om {target} te maken.',
    'money-purse': 'Jouw munten',
    'money-tray': 'Munten die je kunt gebruiken',
    'money-so-far': 'Tot nu toe',
    'money-take-back': 'Terugnemen',
    'money-and': 'en',
    'total': 'Totaal',
    'play-again': 'Opnieuw spelen',
    'sum-double': 'dubbel',
    'sum-half': 'de helft van',
    'sum-part-of': 'van',
    'sum-or': 'of',
    'sum-remainder': 'rest',
    'unit-hours': 'uur',
    'unit-minutes': 'minuten',
    'round-tens': 'Rond af op tientallen',
    'round-hundreds': 'Rond af op honderdtallen',
    'round-thousands': 'Rond af op duizendtallen',
    'sum-area': 'Oppervlakte van de rechthoek',
    'sum-packs': 'pakken',
    'sum-cost': 'kosten',
    'sum-discount': 'korting: wat betaal je?',
    'sum-scale': 'Schaal',
    'sum-mean': 'Wat is het gemiddelde?',
    'sum-minutes-between': 'Hoeveel minuten?',
    'sum-degrees-between': 'Hoeveel graden verschil?',
    'sum-per-hour': 'per uur',
    'sum-volume': 'Inhoud in cm³',
    'round-one-decimal': 'Rond af op 1 decimaal',
    'sum-hypotenuse': 'Rechthoekige driehoek: de schuine zijde?',
    'sum-triangle': 'Oppervlakte van de driehoek',
    'sum-largest-x': 'grootste x =',
    'sum-total-factor': 'De groeifactor in totaal?',
    'keypad': 'Cijfertoetsen',
    'key-delete': 'wissen',
    'key-minus': 'min',
    'key-point': 'punt',
    'key-comma': 'komma',
    'stars-of-three': '{stars} van de 3 sterren'
  },
  es: {
    'praise-3': '¡Un trabajo brillante!',
    'praise-2': '¡Buen trabajo!',
    'praise-1': '¡Bien hecho, sigue así!',
    'praise-0': '¡Seguiste adelante, eso cuenta!',
    'keep-progress-title': '¿Quieres guardar tus puntuaciones?',
    'keep-progress-body': 'Ahora solo están en este dispositivo. Con una cuenta son tuyas en cualquier móvil o tableta donde inicies sesión.',
    'create-account': 'Crear una cuenta',
    'not-now': 'Ahora no',
    'level-up': '¡Subiste de nivel!',
    'unlocked': 'Has desbloqueado:',
    'event-earned': '¡Estuviste aquí! Has ganado:',
    'put-it-on': 'Póntelo',
    'new-best': '¡Tu mejor ronda hasta ahora!',
    'one-way': 'Una forma de hacerlo:',
    'easier-ask': '¿Quieres que el resto sea un poco más fácil?',
    'easier-yes': 'Sí, más fácil',
    'easier-no': 'No, sigo así',
    'welcome-back': '¡Bienvenido de nuevo!',
    'resume-start-again': 'Empezar de nuevo',
    'answer-is': 'La respuesta es',
    'good-try': '¡Buen\u00a0intento, la\u00a0próxima te saldrá!',
    'answer-right': 'respuesta correcta',
    'right-1': '¡Correcto!',
    'right-2': '¡Exacto!',
    'right-3': '¡Bien calculado!',
    'right-4': '¡Eso es!',
    'question': 'Pregunta',
    'of': 'de',
    'score': 'Puntuación',
    'try-again': 'No es correcto, inténtalo de nuevo ',
    'streak': 'Racha',
    'bonus-points': 'puntos extra',
    'bonus-game': 'Juego de pelota',
    'bonus-jump': 'Pelota saltarina',
    'bonus-balloons': 'Globos',
    'bonus-frog': 'Salto de rana',
    'check': 'Comprobar',
    'next': 'Siguiente',
    'money-total': 'Compras un juguete por {first} y un libro por {second}. ¿Cuánto es en total?',
    'money-change': 'Un juguete cuesta {price}. Pagas con {paid}. ¿Cuánto cambio recibes?',
    'money-count': '¿Cuánto dinero hay aquí?',
    'clock-ask': '¿Qué hora es?',
    'clock-face': 'Un reloj',
    'line-ask': '¿Qué número va en la flecha?',
    'line-label': 'Una recta numérica',
    'clock-set-ask': 'Pon el reloj en las {time}.',
    'clock-set-hint': 'Arrastra las agujas.',
    'clock-big-hand': 'La aguja larga',
    'clock-small-hand': 'La aguja corta',
    'line-place-ask': '¿Dónde va el {n}?',
    'line-place-hint': 'Toca o arrastra la flecha.',
    'money-make': '¿Cuántas monedas de {coin} hacen {target}?',
    'money-pick': 'Pon monedas para hacer {target}.',
    'money-purse': 'Tus monedas',
    'money-tray': 'Monedas que puedes usar',
    'money-so-far': 'Hasta ahora',
    'money-take-back': 'Quitar',
    'money-and': 'y',
    'total': 'Total',
    'play-again': 'Jugar de nuevo',
    'sum-double': 'el doble de',
    'sum-half': 'la mitad de',
    'sum-part-of': 'de',
    'sum-or': 'o',
    'sum-remainder': 'resto',
    'unit-hours': 'horas',
    'unit-minutes': 'minutos',
    'round-tens': 'Redondea a la decena',
    'round-hundreds': 'Redondea a la centena',
    'round-thousands': 'Redondea al millar',
    'sum-area': 'Área del rectángulo',
    'sum-packs': 'paquetes',
    'sum-cost': 'cuestan',
    'sum-discount': 'de descuento: ¿cuánto pagas?',
    'sum-scale': 'Escala',
    'sum-mean': '¿Cuál es la media?',
    'sum-minutes-between': '¿Cuántos minutos?',
    'sum-degrees-between': '¿Cuántos grados de diferencia?',
    'sum-per-hour': 'por hora',
    'sum-volume': 'Volumen en cm³',
    'round-one-decimal': 'Redondea a 1 decimal',
    'sum-hypotenuse': 'Triángulo rectángulo: ¿la hipotenusa?',
    'sum-triangle': 'Área del triángulo',
    'sum-largest-x': 'x mayor =',
    'sum-total-factor': '¿El factor de crecimiento total?',
    'keypad': 'Teclado de números',
    'key-delete': 'borrar',
    'key-minus': 'menos',
    'key-point': 'punto',
    'key-comma': 'coma',
    'stars-of-three': '{stars} de 3 estrellas'
  }
};
