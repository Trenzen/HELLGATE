// What happened here. Nobody explains it: it is left standing around in the dark for you to walk past.
// The echoes are the ones who came down before you. Read in order they are one voice, and by the last sector you know whose.
export const ECHOES = [
  [['THE FIRST SHIFT', 'They said the foundry went cold the winter the town emptied. The ovens were still warm. Somebody had been feeding them.'],
    ['THE FIRST SHIFT', 'There were nine of us on the lift. I counted nine. When the doors opened I counted again.'],
    ['THE FIRST SHIFT', 'The gate asked for a tithe. We thought it meant money.']],
  [['THE SECOND NIGHT', 'Do not rest where the floor is warm. Marrow rested where the floor was warm.'],
    ['THE SECOND NIGHT', 'The machines have no drivers. They stop when you look at them, and then they turn to face you.'],
    ['THE SECOND NIGHT', 'I paid it with what was left of Marrow. It opened. It said my name as I went through.']],
  [['THE THIRD NIGHT', 'There is a chair down here, and it is my size.'],
    ['THE THIRD NIGHT', 'The big ones wore uniforms once. Look at the buttons.'],
    ['THE THIRD NIGHT', 'I killed the thing at the gate and it thanked me. I have been trying to forget the voice.']],
  [['BELOW THE CHURCH', 'We did not build this. We only dug until we found the roof of it.'],
    ['BELOW THE CHURCH', 'Every candle in here is lit. I have not met anyone who lights them.'],
    ['BELOW THE CHURCH', 'I knelt, for a joke. Something behind me knelt too.']],
  [['THE WELL', 'The water remembers people. I saw my mother in it, younger than I am.'],
    ['THE WELL', 'They grow in the vats. They come out hungry, and they come out knowing the way up.'],
    ['THE WELL', 'I found nine helmets in a row, and one empty hook.']],
  [['THE VAULT', 'All this gold, and every coin has a name scratched on it. I looked for mine. I wish I had not found it.'],
    ['THE VAULT', 'It does not want us dead. It wants somebody to stand at the door.'],
    ['THE VAULT', 'If you are hearing this you have my boots on. Check the left one. I scratched it on the lift.']],
  [['THE LAST OF IT', 'I remember now. I have been down here before. I always remember at the bottom.'],
    ['THE LAST OF IT', 'The keepers are the ones who reached the end and were tired. That is all they are.'],
    ['THE LAST OF IT', 'When the gate opens it will offer you the chair. Shoot it. I never do.']],
];
// what a keeper says when it is finally allowed to stop
export const LAST_WORDS = {
  tyrant: ['…is the shift over?', '…cold. Oh, that is cold.', '…tell them the ovens are out.'],
  warden: ['…I kept them all buried. I tried.', '…who will ring it now?', '…let me lie down.'],
  matron: ['…are they fed?', '…they were good children.', '…do not leave them down here.'],
  judge: ['…I find myself guilty.', '…you were always going to win. I weighed it.', '…take the scales. Please.'],
  seraph: ['…it was so bright, from the inside.', '…close them. Close them all.', '…you have my face.'],
};
export const INTROS = [
  'The ovens were never put out. Someone has been feeding them.',
  'The floor is a lid. It is warm because of what is under it.',
  'They kept one chair empty.',
  'Nobody built this. They only dug down until they found the roof.',
  'The water remembers everyone who has been in it.',
  'Every coin has a name on it. One of them is yours.',
  'You have been here before.',
];
export const ENDING = 'You put the last round through the chair. Far above, for the first time since the town emptied, the lift starts to climb. There is one of you on it. You count again.';

// a figure standing in the dark, drawn like everything else: flat, blocky, and not quite there
export function ghost_canvas() {
  const c = document.createElement('canvas'); c.width = 48; c.height = 84; const g = c.getContext('2d'), q = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const A = '#9fb4b8', B = '#66797e', C = '#364347', D = '#0c1214';
  q(C, 15, 46, 8, 30); q(C, 26, 46, 8, 28); q(D, 13, 74, 11, 6); q(D, 26, 72, 11, 7); // legs, boots
  q(B, 12, 22, 25, 27); q(A, 14, 23, 10, 12); q(C, 12, 44, 25, 4); q(D, 23, 24, 2, 20); // coat
  q(B, 7, 24, 6, 22); q(B, 36, 24, 6, 20); q(A, 8, 45, 5, 5); q(A, 36, 43, 5, 5); // arms hanging
  q(B, 17, 5, 15, 15); q(A, 18, 5, 9, 5); q(D, 19, 11, 12, 5); q('#dff8ff', 21, 12, 2, 2); q('#dff8ff', 27, 12, 2, 2); q(C, 20, 19, 9, 3); // helmet, two small lights in it
  g.globalCompositeOperation = 'destination-out'; for (let y = 58; y < 84; y++) { g.globalAlpha = (y - 58) / 26; g.fillRect(0, y, 48, 1); } // it does not reach the floor
  return c;
}

// The nine from the lift. Five of them ended up standing at a door. was: the line under the name.
// call: through the walls, once the tithe is paid. rise: before you can see it. act: when the room changes.
// story: what the Grimoire writes down, one part at a time, the more often you put it to rest.
export const KEEPER_LORE = {
  tyrant: {
    was: 'ONCE HALE, STOKER. FIRST OF THE NINE',
    call: ['Somebody left the door open. You are letting the heat out.', 'I can hear your boots. Regulation. I had those boots.'],
    rise: ['Thirty winters I fed them. Nobody ever asked what they were burning.', 'Come in, come in. It is always warm where I am.'],
    act: [['THE OVENS OPEN', 'You want to see what is in them? Everyone wants to see.'], ['NOTHING LEFT TO BURN', 'Then I will use the walls. Then I will use you.']],
    low: ['You are nearly done. Do not be ashamed. They all go quiet at the end.', 'That smell is you.'],
    down: 'My hands. Look at my hands.', win: ['The shift goes on without you.', 'Another shovelful.', 'You burned longer than the last one.'], again: ['You came back? Nobody comes back to the ovens.', 'Still warm, are you?', 'I kept your place by the fire.'],
    memory: 'He took the job so the town would not freeze. When the coal ran out he did not tell anyone.',
    story: ['Hale fed the foundry ovens for thirty winters. He was the first of the nine off the lift, because he said he could feel it was warm down there.', 'The winter the coal ran out the ovens never went cold. He told the town it was peat. He started keeping a list of names, so that somebody would remember them.', 'He paid the gate in one night. When it opened there was a chair beside it, near the heat, and he had been on his feet for thirty years. He only meant to sit for a minute.'],
  },
  warden: {
    was: 'ONCE MARROW, GRAVEDIGGER. YOU PAID A GATE WITH HIM',
    call: ['Six feet is the custom. Down here it is all below six feet.', 'I have one more to dig. I have already measured you.'],
    rise: ['You know my voice. You went through my pockets.', 'Listen. That is for you. I am the only one left who will ring it.'],
    act: [['THE PROCESSION', 'Stand aside. Let them pass. They have been waiting a long time.'], ['EVERY GRAVE AT ONCE', 'I buried them so carefully, and you keep making more.']],
    low: ['Lie down. I will do the rest. I always do the rest.', 'Shh. It is only earth.'],
    down: 'Not on top of the others. Please.', win: ['I will put you next to yourself.', 'Another one with your face. I have a row of them.', 'Rest. I mean it kindly.'], again: ['I just buried you.', 'You dug yourself out. I will go deeper.', 'The earth is not even settled.'],
    memory: 'He rested where the floor was warm. Someone he trusted needed one more for the tithe.',
    story: ['Marrow dug every grave in the town and never charged for a small one. He came down with the nine because somebody would have to bury whoever did not come back.', 'He rested where the floor was warm. In the morning the gate wanted one more, and the friend who was keeping watch looked at him for a long time.', 'The friend walked through. Marrow stood up again. He has buried that same friend many times since, always in the same row, and he never says so because he thinks it would be unkind.'],
  },
  matron: {
    was: 'ONCE SISTER ILSE. THE CHILDREN WENT DOWN WITH HER',
    call: ['Quietly. I have only just got them to sleep.', 'Are you hungry, dear? They are so very hungry.'],
    rise: ['Wipe your feet. Mind the little ones.', 'They cried for days. Then I found something that would feed them.'],
    act: [['THEY ARE WAKING', 'Now look what you have done. All of them. All at once.'], ['SUPPER', 'Hush. Hush. He is only small, but there is enough to go round.']],
    low: ['Hold still, dear. It is quicker when you hold still.', 'There. There. Nearly finished.'],
    down: 'Not in front of the children.', win: ['Eat slowly. Share.', 'He was very brave. Say thank you.', 'You should have had something before you came.'], again: ['You again. You missed bedtime.', 'They asked where you went.', 'I saved some for you. Then I thought, no.'],
    memory: 'She hid forty of them under the school when the soldiers came. Nobody came to say it was over.',
    story: ['Ilse ran the school. When the soldiers came for the town she took forty children under the floor and told them it was a game.', 'It was eleven days before anybody opened the hatch, and it was the wrong hatch. The gate asked for a tithe. She asked if it would feed them.', 'They grew. They are fast, and warm, and they always come when she calls. She does not let herself count their legs.'],
  },
  judge: {
    was: 'ONCE VOSS, TIMEKEEPER. HE COUNTED NINE',
    call: ['You are late. I have written down how late.', 'Every round you fire is entered. The book is nearly full.'],
    rise: ['The company against you. I will hear you kneeling.', 'Nine went down. I signed for nine. Where are the others?'],
    act: [['THE SENTENCE', 'When the bell rings, you will be still. That is all the law has ever asked.'], ['NO APPEAL', 'I have found against everyone who ever came through that door. I was the first.']],
    low: ['The scale does not move for you.', 'Noted. Noted. Noted.'],
    down: 'I object.', win: ['Case closed.', 'Entered into the book. Again.', 'Time of death: the same as always.'], again: ['You have been tried for this already.', 'The verdict stands. So do I.', 'Same charge. Same prisoner.'],
    memory: 'He signed the sheet that said nine came back up. Only the lift came back up.',
    story: ['Voss kept the time for the company. Nine names went down on his sheet, and nine had to come back, or the widows would have to be paid.', 'The lift came up empty. He wrote nine, and signed it. Then he went down to make it true.', 'He found eight. He has weighed everyone who has come since, to see if they are the last one. The scale broke on the first night. He knows. He goes on weighing.'],
  },
  seraph: {
    was: 'THE NINTH. IT HAS YOUR FACE',
    call: ['You got further this time.', 'Do you remember this part? I remember this part.'],
    rise: ['Do not look at my face. You always look at my face.', 'I was so tired. And there was a chair, and it was my size.'],
    act: [['IT LOOKS AT YOU', 'Every one of these eyes was mine. I wanted to be sure I would know you.'], ['PUT OUT THE LIGHT', 'Then do it. Do it properly this time. You never do it properly.']],
    low: ['Here. This is where we stop. Every time.', 'You could sit down.'],
    down: 'Yes. There. Again.', win: ['Not this time either.', 'Go back up. Forget. Come down.', 'I was hoping. I am always hoping.'], again: ['There you are.', 'We have done this before. You lead.', 'Again, then.'],
    memory: 'Check the left boot. The name is scratched where you scratched it.',
    story: ['There were nine on the lift. Everybody remembers eight of the names.', 'The ninth got all the way down, paid with everyone else, and shot the thing in the chair. It wore a helmet like the one you are wearing. It thanked them.', 'Then the ninth sat down, only for a minute, and somewhere far above a lift began to move with one person on it, who did not remember anything at all.'],
  },
};
