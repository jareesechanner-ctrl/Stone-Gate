/* CH1_RODERIC_SUMMONS: public orders, private observation, and two real travel clocks. */
(function(g){'use strict';
const names=(s,name)=>s.roster.some(p=>p.name===name&&p.state==='ready');
const note=[
 'I can keep the outer road at most four more days. After that, every watchman comes inside the keep.',
 'They saw something moving past Oakenshield under fog. It is not a thing I can safely put in a letter. If you want to know what it was, reach the watch before it comes in.'
];
const iron='The watch saw unmarked guild wagons carrying iron past the east ford after dark. They could not make out an escort’s badge or see who signed the order.';
function dispatch(s){
 const nessa=names(s,'Nessa'),rook=names(s,'Rook');
 return {
  setting:'Campfire smoke lies low. At the picket line a bay horse stands white with lather.',
  lines:[
   [nessa?'Nessa':'Beacon rider',nessa?'The rider knows my family’s crossing. He asked me to put this in your hand, and no one else’s. Read the last line first.':'A seal from the north tower. I kept off the main road as far as the ford.'],
   ['Rowan','The castellan, Roderic, wants us at Riverbend. He’ll hold the outer road four more days. After that he pulls his watchers into the keep. Whatever they saw, he won’t put it in ink.'],
   [nessa?'Nessa':'Beacon rider',nessa?'Two carters swear they saw Cael’s iron above the east ford. Could be his vanguard. Could be someone borrowing the badge. Either way, folk are leaving their houses.':'The cottages below the ford are empty. A carter said he saw iron oak on the ridge. I didn’t see the men under it.'],
   [rook?'Rook':'Rowan',rook?'Three days for the wagons if the ground holds. Ride light and you can beat them there. But if the gate slams shut, don’t expect the baggage to be on your heels.':'The wagons can’t cover the road as fast as our riders. If we split, we must decide who stands at the gate before anyone saddles up.']
  ]
 };
}
function arrival(q){
 return q.outerIntel
  ? 'You reached the watch before I called them in. Come up on the wall-walk. Look down at that ford before the fog takes it.'
  : q.result==='late'?'The beacon’s been dark since yesterday. Whatever was moving past Oakenshield is gone, and relief is taking the longer road.'
  : 'I sent for the watch when I saw your column on the road. Your company is here; my outer eyes are not. Get the garrison into the gatehouse.';
}
function orders(s,pace){
 if(pace==='light')return ['Rowan',names(s,'Tarin')?'Tarin, saddle up. We’ll hear what Roderic saw before his watch comes in. The wagons follow.':'Take the riders who are fit. We’ll hear Roderic out before his watch comes inside. The wagons follow.'];
 if(pace==='split')return ['Rowan','Half the company with me. The rest bring the carts. If the road closes behind us, neither half chases the other into the dark.'];
 return ['Rowan','We don’t split on a contested road. Load the carts. We move as one company and take our chances on the clock.'];
}
const api={note,iron,dispatch,arrival,orders};
if(typeof module==='object'&&module.exports)module.exports=api;else g.RiverSummons=api;
})(globalThis);
