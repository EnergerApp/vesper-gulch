import type { BiomeId, Settings, Weapon, WeaponParams, WeaponVisual } from './types.ts'

export interface PackInfo {
  id: string
  name: string
  motto: string
  tint: string
}

export interface CategoryInfo {
  id: string
  name: string
  tactic: string
}

export const PACKS: PackInfo[] = [
  { id: 'camp-foundry', name: 'Camp Foundry', motto: 'Honest iron for the first ridge.', tint: '#e07a3d' },
  { id: 'quarry-charter', name: 'Quarry Charter', motto: 'Take the hill apart and keep the pieces.', tint: '#c4a574' },
  { id: 'kiln-cinder', name: 'Kiln & Cinder', motto: 'Heat, held too long, becomes a plan.', tint: '#ff6a3d' },
  { id: 'rime-atelier', name: 'Rime Atelier', motto: 'Cold glass, then the sound of giving up.', tint: '#9fd7e8' },
  { id: 'glasshouse', name: 'Glasshouse', motto: 'Light, convinced to go in a straight line.', tint: '#f2e3a0' },
  { id: 'storm-bureau', name: 'Storm Bureau', motto: 'Weather, itemized.', tint: '#7eb6ff' },
  { id: 'deep-bore', name: 'Deep Bore', motto: 'The quiet way through.', tint: '#8d6b4a' },
  { id: 'slurry-works', name: 'Slurry Works', motto: 'Everything solid is a rumor.', tint: '#b08968' },
  { id: 'orchard-siege', name: 'Orchard Siege', motto: 'What you plant, you answer for.', tint: '#7dba6a' },
  { id: 'waygate-survey', name: 'Waygate Survey', motto: 'Two doors, one bad idea.', tint: '#b9a0ff' },
  { id: 'lodestone-yard', name: 'Lodestone Yard', motto: 'Iron remembers where it was pulled.', tint: '#6aa4ff' },
  { id: 'fault-line', name: 'Fault Line', motto: 'The ground has a prior engagement.', tint: '#d08a4c' },
  { id: 'night-market', name: 'Night Market', motto: 'Sold after dusk. No receipts.', tint: '#d6b0ff' },
  { id: 'civil-embankment', name: 'Civil Embankment', motto: 'Walls, ramps, and second chances.', tint: '#e6c98a' },
  { id: 'void-apothecary', name: 'Void Apothecary', motto: 'Unlabeled on purpose.', tint: '#c58bff' },
]

export const CATEGORIES: CategoryInfo[] = [
  { id: 'blast', name: 'Blast', tactic: 'Direct explosives, from a rivet-sized charge to a valley bite.' },
  { id: 'cluster', name: 'Cluster', tactic: 'One shell becomes a choir of smaller problems.' },
  { id: 'roller', name: 'Roller', tactic: 'Lands, then goes looking along the slope.' },
  { id: 'bouncer', name: 'Bouncer', tactic: 'Spends a few impacts before it means it.' },
  { id: 'digger', name: 'Digger', tactic: 'Bores through the hill. Some leave the roof standing.' },
  { id: 'builder', name: 'Builder', tactic: 'Raises walls, ramps, and pillars. Some of them last.' },
  { id: 'excavator', name: 'Excavator', tactic: 'Removes ground in a chosen shape. Fall damage does the rest.' },
  { id: 'napalm', name: 'Napalm', tactic: 'Fire that stays. Standing in it is a choice you keep making.' },
  { id: 'beam', name: 'Beam', tactic: 'Instant light. Wind does not get a vote.' },
  { id: 'stream', name: 'Stream', tactic: 'A handful of shots for the price of one order.' },
  { id: 'seeker', name: 'Seeker', tactic: 'Curves toward the other gun. Rudeness with guidance.' },
  { id: 'airstrike', name: 'Airstrike', tactic: 'Calls the sky down on a patch of ground.' },
  { id: 'lightning', name: 'Lightning', tactic: 'Arcs, chains, and a very local thunderstorm.' },
  { id: 'vortex', name: 'Vortex', tactic: 'Pulls the hill into a knot, then the tanks toward it.' },
  { id: 'utility', name: 'Utility', tactic: 'Shields, healing, wind, and other ways to not explode yet.' },
  { id: 'slurry', name: 'Slurry', tactic: 'Turns earth to mud. Mud goes downhill and takes the plan with it.' },
  { id: 'frost', name: 'Frost', tactic: 'Locks the ground brittle. The next blast bites deeper.' },
  { id: 'fuse', name: 'Fuse', tactic: 'Waits. Some of them wait on the ground for company.' },
  { id: 'portal', name: 'Portal', tactic: 'Opens a door, moves a tank, or both.' },
  { id: 'magnet', name: 'Magnet', tactic: 'Drags a tank along the ridge, or shoves it off.' },
  { id: 'mirror', name: 'Mirror', tactic: 'The next hit comes back, mostly.' },
  { id: 'briar', name: 'Briar', tactic: 'A seed that grows thorns and a bill across later turns.' },
  { id: 'acid', name: 'Acid', tactic: 'Eats the hill slowly. Cover is a temporary story.' },
  { id: 'quake', name: 'Quake', tactic: 'Shakes the ridge until it slumps toward the lower side.' },
  { id: 'meteor', name: 'Meteor', tactic: 'Stones out of the sky that leave rock where they land.' },
]

const THEME: Record<string, string[]> = {
  'camp-foundry': ['blast', 'stream', 'utility', 'fuse', 'cluster', 'roller'],
  'quarry-charter': ['digger', 'excavator', 'roller', 'builder', 'quake'],
  'kiln-cinder': ['napalm', 'meteor', 'blast', 'fuse'],
  'rime-atelier': ['frost', 'bouncer', 'mirror', 'beam'],
  'glasshouse': ['beam', 'mirror', 'lightning', 'stream'],
  'storm-bureau': ['lightning', 'airstrike', 'stream', 'utility'],
  'deep-bore': ['digger', 'fuse', 'excavator', 'quake'],
  'slurry-works': ['slurry', 'acid', 'roller', 'excavator'],
  'orchard-siege': ['briar', 'cluster', 'builder', 'napalm'],
  'waygate-survey': ['portal', 'seeker', 'vortex', 'utility'],
  'lodestone-yard': ['magnet', 'seeker', 'vortex', 'lightning'],
  'fault-line': ['quake', 'builder', 'excavator', 'blast'],
  'night-market': ['fuse', 'mirror', 'portal', 'cluster', 'vortex'],
  'civil-embankment': ['builder', 'utility', 'briar', 'blast'],
  'void-apothecary': ['acid', 'vortex', 'meteor', 'napalm', 'portal', 'frost'],
}

const NAMES: Record<string, string[]> = {
  blast: ['Clinker Wad', 'Crucible Bell', 'Soot Cask', 'Rivet Measure', 'Bellows Loaf', 'Ingot Hymn', 'Scale Coffer', 'Ember Billow', 'Kiln Drum', 'Tuyere Knock', 'Hearth Charge', 'Cinder Pug'],
  cluster: ['Scatter Tithe', 'Pebble Choir', 'Split Coffer', 'Nest of Nails', 'Fragment Waltz', 'Gravel Sermon', 'Confetti Ore', 'Brood Charge', 'Little Census', 'Shrapnel Hymn', 'Seed Rain', 'Buckshot Orchard'],
  roller: ['Millstone Pup', 'Keg Tumble', 'Cobble Wheel', 'Barrel Pilgrim', 'Grind Hymn', 'Rut Crawler', 'Dolmen Roll', 'Quern Pup', 'Slab Looper', 'Rimstone Drum', 'Gutter Boulder', 'Track Keg'],
  bouncer: ['Marble Psalm', 'Glass Hopper', 'Spring Tithe', 'Ricochet Lark', 'Pellet Choir', 'Bank-Shot Bell', 'Skipstone', 'Vaulting Cask', 'Echo Marble', 'Trill Hopper', 'Pinball Relic', 'Rubber Hymn'],
  digger: ['Auger Psalm', 'Mole Tithe', 'Shoring Needle', 'Bore Hymn', 'Gallery Worm', 'Spoil Auger', 'Adit Crawler', 'Undercut', 'Wormgate', 'Deep Courtesy', 'Pick Hymn', 'Tunnel Loaf'],
  builder: ['Berm Loaf', 'Parapet Seed', 'Ramp Tithe', 'Buttress Hymn', 'Mound Coffer', 'Causeway Pug', 'Terrace Charge', 'Embankment Bell', 'Spur of Clay', 'Windbreak', 'Pillar Tithe', 'Fill Hymn'],
  excavator: ['Cutbank Saw', 'Trench Hymn', 'Scour Coffer', 'Sluice Cut', 'Quarry Psalm', 'Overburden', 'Channel Knife', 'Scarp Slice', 'Hollow Measure', 'Graben Pick', 'Daylight Cut', 'Adit Scoop'],
  napalm: ['Cinder Syrup', 'Kiln Honey', 'Soot Lacquer', 'Ember Salve', 'Tar Hymn', 'Wick Tithe', 'Pitch Orchard', 'Slow Torch', 'Glaze Fire', 'Hearth Sap', 'Creosote Psalm', 'Lamp-Oil Bell'],
  beam: ['Glass Hymn', 'Lantern Rake', 'Prism Knife', 'Noon Wire', 'Gutter Light', 'Clearcut Ray', 'Violet Measure', 'Sunline', 'Lattice Beam', 'Quiet Lance', 'Afterglow Cut', 'Hymn of Focus'],
  stream: ['Needle Census', 'Stitch Fire', 'Pellet Hymn', 'Rivet Rain', 'Dart Choir', 'Sprue Burst', 'Hail of Tacks', 'Quill Volley', 'Bead Storm', 'Sparrow Shot', 'Cassette Burst', 'Tick Tithe'],
  seeker: ['Moth Navigant', 'Lodestar Pup', 'Hawk Tithe', 'Kindling Wisp', 'Hound of Angle', 'Owl Measure', 'Veer Hymn', 'Compass Moth', 'Faithful Dart', 'Dusk Hound', 'Turning Psalm', 'Needle Pilgrim'],
  airstrike: ['Overcast Tithe', 'Ceiling Hymn', 'Rain of Casks', 'Choir from Cloud', 'Ledger of Bombs', 'Skylight Fall', 'Nimbus Bill', 'Drop Psalm', 'Ceiling Nails', 'Altostratus', 'Gull Strike', 'Weather Glass'],
  lightning: ['Stormglass', 'Arc Tithe', 'Blue Sermon', 'Fault Spark', 'Choir of Cracks', 'Needle Weather', 'Capacitor Hymn', 'Sheet Flash', 'Rumor of Thunder', 'Spine Arc', 'Glass Storm', 'Bright Debt'],
  vortex: ['Wellmouth', 'Swallow Tithe', 'Lens Hymn', 'Quiet Maelstrom', 'Hollow Star', 'Drain Psalm', 'Orbit Coffer', 'Spiral Rent', 'Weight Bell', 'Core Pull', 'Eye of the Cut', 'Gravity Loaf'],
  utility: ['Bulwark Hex', 'Mend Lantern', 'Spare March', 'Gale Charter', 'Dead Calm', 'Blink Culvert', 'Spotter Flare', 'Anchor Pin', 'Syphon Cup', 'Overcharge Coal', 'Smoke Etiquette', 'Second Primer'],
  slurry: ['Sluice Pearl', 'Mud Hymn', 'Brown Lantern', 'Slump Tithe', 'Ooze Measure', 'Clay Tide', 'Soft Quarry', 'Mire Bell', 'Gutter Honey', 'Liquor of Earth', 'Settle Psalm', 'Bank Melt'],
  frost: ['Rime Nail', 'Glass Orchard', 'Hoarfrost Tithe', 'Brittle Hymn', 'Shard Psalm', 'Pale Lattice', 'Freeze Bill', 'Crystal Debt', 'Quiet Ice', 'Window Crack', 'Marl Frost', 'Kiln of Cold'],
  fuse: ['Patience Cask', 'Tick Hymn', 'Late Bell', 'Mine of Courtesy', 'Delay Tithe', 'Second Thoughts', 'Wick Psalm', 'Armed Loaf', 'Clockwork Wad', 'Linger Charge', 'Trapdoor', 'Afterclap'],
  portal: ['Waygate Pair', 'Culvert Hymn', 'Elsewhere Tithe', 'Two-Door Psalm', 'Fold in the Air', 'Shortcut Bell', 'Violet Culvert', 'Twin Threshold', 'Detour Measure', 'Loop Gate', 'Side Door', 'Please Exit'],
  magnet: ['Lodestone Yank', 'Pole Courtesy', 'Iron Tithe', 'Attract Hymn', 'Repel Bell', 'Field Nail', 'Compass Tug', 'Blue Iron', 'Drag Psalm', "Keeper's Pull", 'Ferrous Debt', 'Anchor Wind'],
  mirror: ['Looking-Glass', 'Return to Sender', 'Silver Tithe', 'Echo Pane', 'Polite Reflection', 'Bright Refusal', 'Mirror Hymn', 'Glint Wall', 'Reversed Measure', 'Catchlight', 'Pane of No', 'Ricochet Glass'],
  briar: ['Thorn Tithe', 'Orchard Debt', 'Seed Hymn', 'Vine Psalm', 'Bramble Bell', 'Growing Invoice', 'Root Coffer', 'Hedgerow', 'Bloom Charge', 'Green Fuse', 'Briar Lease', 'Trellis of Teeth'],
  acid: ['Vitriol Cup', 'Etch Hymn', 'Green Patience', 'Bite Tithe', 'Solvent Psalm', 'Glassworm', 'Drip Debt', 'Slow Teeth', 'Aqua Fortis', 'Pock Mark', 'Hungry Dew', 'Silt Eater'],
  quake: ['Fault Loaf', 'Landslide Tithe', 'Shear Hymn', 'Tremor Bell', 'Scarp Shrug', 'Afterslip', 'Graben Hymn', 'Rolling Ground', 'Dust Choir', 'Knee of the Hill', 'Long Rumble', 'Settle Up'],
  meteor: ['Guest from Noon', 'Cinder Caller', 'Falling Ingot', 'Sky Iron', 'Hailstone Tithe', 'Burning Marl', 'Star Scrap', 'Anvil Rain', 'Ore Psalm', 'Dropped Hearth', 'Night Gravel', 'Late Meteor'],
}

const FLAVOR: Record<string, string[]> = {
  blast: ['A tight charge for a target you can name.', 'The standard argument.', 'It plans to miss a little and still matter.', 'Flattens along the ground instead of digging a well.', 'Prefers to punch downward.', 'Opens at the top of the arc.', 'Slow, rude, and large.', 'Light enough that wind is a co-author.', 'Counts to itself, then agrees.', 'The hill feels it in the next county.', 'Two voices, one order.', 'Goes into the dirt before it speaks.'],
  cluster: ['Splits into a small census.', 'A wide peppering.', 'Children that roll after they land.', 'A nest that digs when it opens.', 'Hot fragments.', 'A dense little storm.', 'Fewer pieces, meaner ones.', 'A late split, after the apex.', 'Wide and shallow.', 'A narrow fan.', 'Frost in the shrapnel.', 'The classic rude handful.'],
  roller: ['A short angry tumble.', 'Keeps going until the slope says no.', 'Heavy, and hard to argue with.', 'Drops fire as it rolls.', 'Fast and light.', 'A long commute, then a crater.', 'Bounces once, then commits to the ground.', 'Muddy. The path slumps behind it.', 'Climbs poorly. Falls gladly.', 'A keg with opinions.', 'Short roll, big end.', 'The gutter is a weapon if you aim the gutter.'],
  bouncer: ['Two polite hops.', 'Three, with most of the speed kept.', 'A glass hop that shatters bright.', 'Many small insults.', 'Loses heart quickly.', 'High and elastic.', 'Skips across water-flat dirt.', 'One hard bounce, then the truth.', 'Erratic and cheerful.', 'A long series of pings.', 'Heavy first hit, soft last.', 'Almost a stream of ricochets.'],
  digger: ['A short bore and a loud end.', 'The tunnel falls in behind it.', 'Leaves a rock-lined gallery.', 'A long commute under the hill.', 'Wide bite, short trip.', 'Comes up under the far slope.', 'Cheap and dirty.', 'The shoring holds.', 'A mean little mole.', 'Bores flat, then drops.', 'Deep and narrow.', 'The courtesy is the explosion at the end.'],
  builder: ['A soil mound. Shoot it later if you regret it.', 'A rock wall. It does not slump.', 'A ramp facing right.', 'A ramp facing left.', 'A narrow rock pillar.', 'A long low terrace.', 'A broader hill of fill.', 'A tall buttress.', 'A gentle causeway.', 'A windbreak of packed earth.', 'A stone needle.', 'Enough dirt to change the next shot.'],
  excavator: ['A tidy trench.', 'A deeper cut.', 'A shaft under the impact.', 'A wide bowl.', 'A horizontal slice through the hill.', 'A notch in the skyline.', 'A long shallow scrape.', 'Two shafts, rude twins.', 'A bowl that eats a pad.', 'A thin deep slice.', 'A daylight cut across the ridge.', 'Scoops the top off a peak.'],
  napalm: ['A puddle of heat.', 'Sticks and stays.', 'A wide lacquer of fire.', 'Small, fierce, and patient.', 'Runs downhill as flame.', 'A short angry burn.', 'Several burning children.', 'Slow to die.', 'Glazes the rock.', 'A sap that keeps the hill lit.', 'Creosote dark, then bright.', 'A bell of fire over a small crater.'],
  beam: ['A clean line.', 'A short sweep.', 'Pierces and keeps going.', 'Wide enough to matter.', 'Three pulses along one bearing.', 'Thin and cruel.', 'A fan of light.', 'Long, if you give it power.', 'A lattice, three rays.', 'Quiet only in the name.', 'Leaves a hot scar.', 'Focus buys damage, not mercy.'],
  stream: ['Four needles.', 'A stitched line of sparks.', 'Six pellets.', 'A rain of rivets.', 'A tight choir.', 'A wide sprue of darts.', 'Tacks, many and small.', 'Quills with a bit of dig.', 'Beads that bounce.', 'A storm of sparrows, light and fast.', 'A cassette of eight.', 'Ticks out in a hurry.'],
  seeker: ['A moth with a destination.', 'Loves the high road, then the enemy.', 'Waits, then turns hard.', 'Eager to the point of foolishness.', 'A hawk with a wide turn.', 'An owl, slow and certain.', 'Veers late.', 'A compass that believes.', 'Faithful and a little slow.', 'Hunts from above.', 'Turns like it means it.', 'A pilgrim that rarely gets lost.'],
  airstrike: ['A line of falling casks.', 'A longer line.', 'A cross.', 'A chevron.', 'Walks across the ridge.', 'A dense knot.', 'Three heavy guests.', 'A wide cross.', 'Scattered, like weather.', 'A sharp chevron.', 'Many small nails.', 'A short brutal row.'],
  lightning: ['One bolt to the mark.', 'Chains toward the other tank.', 'A sheet, wide and shallow.', 'A small personal storm.', 'A bright nail.', 'A chain with a long reach.', 'Sheet lightning, low damage, big scare.', 'A bolt that also digs.', 'Several strikes along a line.', 'The spine of a storm.', 'Glass-bright and thin.', 'You will owe the sky something.'],
  vortex: ['A modest swallow.', 'Pulls the nearer tank.', 'A lens that eats dirt.', 'Quiet, then not.', 'A wide orbit.', 'Drains toward the center.', 'A strong yank.', 'Spiral, then a crater.', 'Heavy and slow.', 'The core is the weapon.', 'Pulls, then implodes.', 'A loaf of gravity. It sits on the hill.'],
  utility: ['A hex that soaks the next hurt.', 'Light, and a few hit points back.', 'Two more times you may move.', 'Sets the wind toward them.', 'The air agrees to wait.', 'A short step through the hill.', 'A flare. Small damage, spoiled aim.', 'They do not walk next turn.', 'A cup that takes and gives.', 'The next thing you fire hits harder.', 'Their next shot comes out crooked.', 'The next order fires twice.'],
  slurry: ['A pearl of mud.', 'The hill forgets it was solid.', 'A wide slump.', 'Shallow and slippery.', 'A tide of clay.', 'Softens a landing pad.', 'A deep conversion.', 'Mud with a temper.', 'Honey-slow flow.', 'The liquor eats the angle.', 'Keeps moving on later turns.', 'Melts the bank under a tank.'],
  frost: ['A nail of ice.', 'A wide orchard of frost.', 'Brittle, and ready to shatter.', 'Locks a wall in place.', 'Shards now, hole later.', 'A pale lattice over the ridge.', 'Freezes, then cracks itself.', 'A debt the next blast collects.', 'Quiet ice, large and thin.', 'The window gives.', 'Marl turned to glass.', 'Cold enough to keep a tunnel honest.'],
  fuse: ['A short count.', 'A longer count.', 'A mine with manners.', 'Waits for a neighbor.', 'A delay you can watch.', 'Second thoughts, then a crater.', 'A wick and a small blast.', 'Arms itself on the dirt.', 'Clockwork, brief.', 'Lingers as a trap.', 'The trapdoor under a landing.', 'The clap arrives late and large.'],
  portal: ['A pair of doors for later shots.', 'A culvert across the ridge.', 'Sends them elsewhere if they are close.', 'Two doors, generous radius.', 'Folds you toward the impact.', 'A shortcut and a shove.', 'A violet door with a long life.', 'Twin thresholds, tight and precise.', 'Moves you a measured step.', 'A loop a shell can fall into.', 'A side door under their pad.', 'Please exit. They do.'],
  magnet: ['A yank along the ground.', 'A polite, shorter pull.', 'A shove off the pad.', 'A strong attract.', 'A hard repel.', 'A nail of a pull, narrow and sure.', 'Tugs them toward the impact.', 'Blue iron, wide and mild.', 'A drag that also digs.', 'The keeper pulls hard.', 'Lifts the ground under them.', 'Pushes, and the wind notices.'],
  mirror: ['The next hit returns most of itself.', 'A fuller reflection.', 'A silver refusal, plus a little shield.', 'Sends it back brighter.', 'Polite: less damage returned, less taken.', 'A hard no.', 'One clean reflection.', 'A wall of glint. Two charges.', 'Reversed, and slightly healed.', 'Catches light and harm.', 'A pane. One charge, strong.', 'Glass that answers.'],
  briar: ['A thorn that grows for a few turns.', 'The invoice gets larger.', 'A seed on their pad.', 'Vines with a wide reach.', 'A bell of bramble.', 'Slow growth, steady hurt.', 'Roots that raise a mound.', 'A hedge across the middle.', 'It blooms, then bites.', 'A green fuse, short and sharp.', 'A lease of four turns.', 'Teeth, trellised, in the dirt.'],
  acid: ['A cup of vitriol.', 'Etches a neat hole over time.', 'Patient and wide.', 'Bites now and later.', 'A solvent pool.', 'Eats rock-slow, dirt-fast.', 'A drip that keeps the appointment.', 'Teeth, slow ones.', 'Aqua fortis, concentrated.', 'Pocks the surface.', 'Hungry, and not proud.', 'Eats a silt bank out from under a plan.'],
  quake: ['A loaf of shaking.', 'The slope gives.', 'A shear along the ridge.', 'A bell that the ground answers.', 'The scarp shrugs.', 'Afterslip. It is not done.', 'A graben, low and wide.', 'The ground rolls downhill.', 'Dust, and a new skyline.', 'Drops a knee out of the hill.', 'A long rumble.', 'Settle, whether you asked or not.'],
  meteor: ['One heavy guest.', 'Calls three.', 'Ingots, hot, in a row.', 'Sky iron, and it stays as rock.', 'A tithe of hailstones.', 'Burning marl, fire included.', 'Scrap, scattered.', 'An anvil. You will feel the mass.', 'Ore that becomes a pillar of sorts.', 'Drops on the hearth of their pad.', 'Night gravel, many and small.', 'Late, large, and finished with stone.'],
}

const LOOK: Record<string, { hue: number; impacts: string[]; trails: string[]; shapes: string[]; distort: WeaponVisual['distort']; fire: string; boom: string }> = {
  blast: { hue: 24, impacts: ['crater', 'dirtfan', 'scorch', 'crater'], trails: ['smoke', 'dust', 'sparks', 'embers', 'ribbon'], shapes: ['orb', 'keg', 'anvil', 'boulder', 'capsule', 'pebble'], distort: 'none', fire: 'thump', boom: 'boom' },
  cluster: { hue: 42, impacts: ['clusterpop', 'dirtfan', 'crater', 'glassbreak'], trails: ['smoke', 'sparks', 'pixel', 'sand', 'echo'], shapes: ['pebble', 'seed', 'cube', 'ring', 'saw', 'drop'], distort: 'none', fire: 'crack', boom: 'crunch' },
  roller: { hue: 28, impacts: ['dirtfan', 'crater', 'mudslide', 'scorch'], trails: ['dust', 'sand', 'smoke', 'slime'], shapes: ['keg', 'boulder', 'disc', 'gear', 'pebble', 'orb'], distort: 'none', fire: 'growl', boom: 'crunch' },
  bouncer: { hue: 198, impacts: ['glassbreak', 'crater', 'clusterpop', 'mirrorflash'], trails: ['sparks', 'echo', 'runes', 'ribbon', 'ice'], shapes: ['orb', 'ring', 'disc', 'marble', 'cube', 'capsule'], distort: 'ripple', fire: 'chime', boom: 'glass' },
  digger: { hue: 26, impacts: ['digspray', 'dirtfan', 'crater', 'quake'], trails: ['dust', 'sand', 'smoke', 'pixel'], shapes: ['auger', 'needle', 'dart', 'drill', 'shard', 'capsule'], distort: 'none', fire: 'growl', boom: 'crunch' },
  builder: { hue: 40, impacts: ['buildup', 'dirtfan', 'leafburst', 'crater'], trails: ['dust', 'sand', 'petals', 'smoke'], shapes: ['cube', 'keg', 'anvil', 'boulder', 'seed', 'brick'], distort: 'none', fire: 'thump', boom: 'clang' },
  excavator: { hue: 16, impacts: ['dirtfan', 'digspray', 'quake', 'crater'], trails: ['dust', 'sand', 'smoke', 'pixel'], shapes: ['saw', 'shard', 'blade', 'anvil', 'needle', 'disc'], distort: 'none', fire: 'zip', boom: 'crunch' },
  napalm: { hue: 12, impacts: ['firebloom', 'scorch', 'dirtfan', 'firebloom'], trails: ['fire', 'embers', 'smoke', 'sparks', 'ribbon'], shapes: ['drop', 'flame', 'orb', 'vial', 'comet', 'seed'], distort: 'heat', fire: 'hiss', boom: 'sizzle' },
  beam: { hue: 52, impacts: ['beamflash', 'scorch', 'glassbreak', 'beamflash'], trails: ['runes', 'sparks', 'soul', 'ribbon', 'echo'], shapes: ['needle', 'prism', 'lance', 'ring', 'bolt', 'crystal'], distort: 'heat', fire: 'zip', boom: 'glass' },
  stream: { hue: 210, impacts: ['clusterpop', 'crater', 'sparks', 'glassbreak'], trails: ['sparks', 'pixel', 'ribbon', 'echo', 'smoke'], shapes: ['dart', 'needle', 'pebble', 'seed', 'bolt', 'shard'], distort: 'none', fire: 'zip', boom: 'crack' },
  seeker: { hue: 332, impacts: ['crater', 'firebloom', 'implode', 'scorch'], trails: ['ribbon', 'soul', 'helix', 'embers', 'smoke'], shapes: ['moth', 'dart', 'eye', 'comet', 'crescent', 'needle'], distort: 'none', fire: 'whoosh', boom: 'boom' },
  airstrike: { hue: 220, impacts: ['meteorcrash', 'crater', 'clusterpop', 'scorch'], trails: ['smoke', 'fire', 'echo', 'sand', 'embers'], shapes: ['cross', 'dart', 'bomb', 'chevron', 'capsule', 'shard'], distort: 'heat', fire: 'whoosh', boom: 'boom' },
  lightning: { hue: 205, impacts: ['thunder', 'beamflash', 'glassbreak', 'thunder'], trails: ['arc', 'sparks', 'runes', 'echo'], shapes: ['bolt', 'shard', 'needle', 'cross', 'zig', 'crystal'], distort: 'jitter', fire: 'crack', boom: 'thunder' },
  vortex: { hue: 275, impacts: ['implode', 'portalrip', 'quake', 'implode'], trails: ['vortex', 'soul', 'helix', 'runes', 'bubbles'], shapes: ['ring', 'helix', 'orb', 'coil', 'portal', 'disc'], distort: 'lens', fire: 'whoosh', boom: 'implode' },
  utility: { hue: 164, impacts: ['shieldbubble', 'mendglow', 'portalrip', 'mirrorflash'], trails: ['runes', 'soul', 'bubbles', 'ribbon', 'echo'], shapes: ['lantern', 'hex', 'ring', 'seed', 'banner', 'orb'], distort: 'ripple', fire: 'chime', boom: 'bell' },
  slurry: { hue: 30, impacts: ['mudslide', 'splash', 'dirtfan', 'mudslide'], trails: ['slime', 'bubbles', 'dust', 'sand'], shapes: ['drop', 'orb', 'blob', 'pebble', 'disc', 'vial'], distort: 'ripple', fire: 'bubble', boom: 'splash' },
  frost: { hue: 192, impacts: ['iceshatter', 'frostcoat', 'glassbreak', 'iceshatter'], trails: ['ice', 'shards', 'runes', 'echo'], shapes: ['icicle', 'crystal', 'shard', 'diamond', 'ring', 'prism'], distort: 'ripple', fire: 'chime', boom: 'shatter' },
  fuse: { hue: 18, impacts: ['crater', 'clusterpop', 'scorch', 'dirtfan'], trails: ['smoke', 'sparks', 'echo', 'embers'], shapes: ['mine', 'keg', 'orb', 'cube', 'alarm', 'capsule'], distort: 'none', fire: 'tick', boom: 'boom' },
  portal: { hue: 282, impacts: ['portalrip', 'implode', 'mirrorflash', 'portalrip'], trails: ['soul', 'vortex', 'runes', 'helix', 'echo'], shapes: ['portal', 'ring', 'crescent', 'door', 'orb', 'helix'], distort: 'lens', fire: 'whoosh', boom: 'implode' },
  magnet: { hue: 222, impacts: ['magnetfield', 'thunder', 'implode', 'clang'], trails: ['arc', 'helix', 'runes', 'sparks'], shapes: ['horseshoe', 'orb', 'bolt', 'ring', 'anvil', 'shard'], distort: 'lens', fire: 'hum', boom: 'clang' },
  mirror: { hue: 200, impacts: ['mirrorflash', 'glassbreak', 'beamflash', 'shieldbubble'], trails: ['echo', 'sparks', 'runes', 'ribbon'], shapes: ['mirror', 'shard', 'disc', 'prism', 'pane', 'crescent'], distort: 'ripple', fire: 'chime', boom: 'glass' },
  briar: { hue: 118, impacts: ['vine', 'leafburst', 'buildup', 'vine'], trails: ['petals', 'soul', 'ribbons', 'bubbles'], shapes: ['thorn', 'seed', 'leaf', 'pod', 'crescent', 'vine'], distort: 'none', fire: 'string', boom: 'leaf' },
  acid: { hue: 96, impacts: ['acidburn', 'splash', 'scorch', 'acidburn'], trails: ['acid', 'bubbles', 'slime', 'smoke'], shapes: ['vial', 'drop', 'blob', 'orb', 'skull', 'capsule'], distort: 'heat', fire: 'hiss', boom: 'sizzle' },
  quake: { hue: 22, impacts: ['quake', 'dirtfan', 'crater', 'mudslide'], trails: ['dust', 'sand', 'smoke', 'pixel'], shapes: ['boulder', 'cube', 'anvil', 'disc', 'orb', 'crack'], distort: 'jitter', fire: 'growl', boom: 'crunch' },
  meteor: { hue: 8, impacts: ['meteorcrash', 'firebloom', 'crater', 'scorch'], trails: ['fire', 'smoke', 'embers', 'sand'], shapes: ['meteor', 'boulder', 'comet', 'anvil', 'shard', 'orb'], distort: 'heat', fire: 'whoosh', boom: 'boom' },
}

function hsl(h: number, s: number, l: number): [number, number, number] {
  const sn = s / 100
  const ln = l / 100
  const c = (1 - Math.abs(2 * ln - 1)) * sn
  const hp = ((h % 360) + 360) % 360 / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0, g = 0, b = 0
  if (hp < 1) { r = c; g = x }
  else if (hp < 2) { r = x; g = c }
  else if (hp < 3) { g = c; b = x }
  else if (hp < 4) { g = x; b = c }
  else if (hp < 5) { r = x; b = c }
  else { r = c; b = x }
  const m = ln - c / 2
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]
}

function baseParams(over: Partial<WeaponParams> = {}): WeaponParams {
  return {
    gravity: 1,
    speed: 1,
    wind: 1,
    bounces: 0,
    restitution: 0.64,
    roll: 0,
    dig: 0,
    fuse: 0,
    homing: 0,
    homingDelay: 0,
    count: 1,
    spread: 0,
    linger: 0,
    ex: 1,
    ey: 1,
    airburst: false,
    shoring: false,
    quake: 0,
    proximity: 0,
    kind: 'standard',
    child: 'shell',
    pattern: 'line',
    force: 0,
    ...over,
  }
}

function recipe(cat: string, v: number): { damage: number; radius: number; params: WeaponParams } {
  switch (cat) {
    case 'blast': {
      const kind = ['pin', 'standard', 'wide', 'flat', 'deep', 'air', 'heavy', 'float', 'delay', 'rumble', 'pair', 'bunker'][v]
      return {
        damage: [40, 34, 26, 30, 36, 28, 32, 20, 34, 24, 18, 38][v],
        radius: [15, 24, 40, 26, 20, 28, 46, 18, 24, 32, 16, 30][v],
        params: baseParams({
          kind,
          gravity: [1, 1, 1, 0.95, 1.08, 1, 1.28, 0.46, 1, 1, 0.92, 1.05][v],
          speed: [1.08, 1, 0.94, 1, 0.92, 1.02, 0.76, 1.18, 1, 0.9, 1, 0.84][v],
          wind: [0.65, 1, 1.2, 1, 0.75, 1.25, 0.5, 1.5, 1, 0.85, 1, 0.55][v],
          ex: kind === 'flat' ? 1.75 : kind === 'deep' ? 0.58 : 1,
          ey: kind === 'flat' ? 0.5 : kind === 'deep' ? 1.6 : 1,
          airburst: kind === 'air',
          fuse: kind === 'delay' ? 0.9 : 0,
          quake: kind === 'rumble' ? 14 : 0,
          count: kind === 'pair' ? 2 : 1,
          spread: kind === 'pair' ? 8 : 0,
          dig: kind === 'bunker' ? 90 : 0,
        }),
      }
    }
    case 'cluster': {
      const child = ['shell', 'shell', 'roller', 'digger', 'napalm', 'shell', 'shell', 'shell', 'frost', 'shell', 'frost', 'shell'][v]
      return {
        damage: [16, 14, 15, 14, 12, 18, 20, 15, 13, 17, 12, 15][v],
        radius: [12, 11, 12, 11, 13, 14, 15, 12, 12, 13, 12, 12][v],
        params: baseParams({
          kind: 'split',
          count: [5, 7, 4, 4, 6, 8, 3, 5, 6, 4, 5, 9][v],
          spread: [18, 28, 14, 12, 22, 16, 10, 20, 26, 12, 18, 24][v],
          child,
          gravity: [1, 0.9, 1.05, 1, 0.95, 1, 1.1, 0.85, 1, 1.05, 0.9, 0.8][v],
          airburst: v === 7,
        }),
      }
    }
    case 'roller':
      return {
        damage: [30, 28, 36, 22, 24, 34, 26, 20, 24, 32, 38, 27][v],
        radius: [18, 20, 24, 16, 15, 26, 18, 22, 16, 20, 28, 18][v],
        params: baseParams({
          kind: ['short', 'long', 'heavy', 'fire', 'light', 'long', 'bounce', 'mud', 'cliff', 'keg', 'short', 'gutter'][v],
          roll: [90, 200, 150, 160, 240, 260, 120, 180, 200, 140, 80, 220][v],
          gravity: [1, 1.05, 1.3, 1, 0.75, 1.1, 0.95, 1, 0.9, 1.15, 1.2, 1][v],
          speed: [0.9, 0.95, 0.8, 1, 1.15, 0.9, 1, 0.95, 1.05, 0.85, 0.8, 1][v],
          wind: [0.6, 0.7, 0.4, 0.8, 1.2, 0.55, 0.7, 0.65, 0.9, 0.5, 0.45, 0.75][v],
          bounces: v === 6 ? 1 : 0,
          linger: v === 3 ? 3 : 0,
          child: v === 7 ? 'mud' : 'shell',
        }),
      }
    case 'bouncer':
      return {
        damage: [22, 20, 18, 12, 16, 24, 20, 28, 14, 11, 26, 13][v],
        radius: [16, 15, 14, 11, 13, 18, 14, 20, 12, 10, 18, 12][v],
        params: baseParams({
          kind: 'bounce',
          bounces: [2, 3, 3, 6, 4, 3, 5, 1, 4, 8, 2, 5][v],
          restitution: [0.62, 0.78, 0.7, 0.55, 0.5, 0.84, 0.66, 0.48, 0.72, 0.6, 0.58, 0.8][v],
          gravity: [0.9, 0.85, 0.95, 1, 1.05, 0.75, 0.9, 1.1, 0.88, 0.95, 1.15, 0.8][v],
          speed: [1.05, 1.1, 1, 1.15, 0.95, 1.2, 1.05, 0.9, 1.12, 1.18, 0.92, 1.08][v],
        }),
      }
    case 'digger':
      return {
        damage: [32, 28, 30, 34, 26, 36, 22, 30, 24, 28, 38, 33][v],
        radius: [20, 18, 16, 22, 24, 18, 16, 15, 17, 19, 18, 26][v],
        params: baseParams({
          kind: v % 4 === 2 ? 'shore' : 'bore',
          dig: [110, 160, 200, 240, 90, 220, 80, 210, 130, 180, 260, 150][v],
          shoring: v % 4 === 2,
          gravity: [0.35, 0.3, 0.25, 0.4, 0.5, 0.22, 0.45, 0.28, 0.33, 0.55, 0.2, 0.38][v],
          speed: [0.85, 0.9, 0.8, 0.95, 0.75, 1, 0.7, 0.88, 0.82, 0.78, 1.05, 0.86][v],
          wind: 0.25,
        }),
      }
    case 'builder': {
      const kind = ['mound', 'wall', 'rampR', 'rampL', 'pillar', 'terrace', 'mound', 'wall', 'rampR', 'terrace', 'pillar', 'mound'][v]
      return {
        damage: [6, 8, 5, 5, 10, 4, 7, 9, 5, 4, 12, 6][v],
        radius: [28, 18, 36, 36, 10, 42, 34, 16, 40, 48, 9, 30][v],
        params: baseParams({
          kind,
          force: [18, 28, 22, 22, 40, 12, 20, 34, 24, 14, 48, 16][v],
          gravity: 1,
          speed: 0.95,
        }),
      }
    }
    case 'excavator': {
      const kind = ['trench', 'trench', 'shaft', 'bowl', 'slice', 'notch', 'trench', 'shaft', 'bowl', 'slice', 'wide', 'notch'][v]
      return {
        damage: [8, 10, 12, 9, 11, 14, 7, 13, 10, 12, 8, 15][v],
        radius: [34, 28, 16, 40, 36, 22, 46, 14, 48, 30, 56, 26][v],
        params: baseParams({
          kind,
          force: [22, 36, 70, 18, 16, 28, 16, 90, 22, 20, 14, 34][v],
          speed: 1,
          gravity: 1,
        }),
      }
    }
    case 'napalm':
      return {
        damage: [18, 16, 14, 22, 15, 20, 12, 17, 19, 16, 21, 18][v],
        radius: [26, 30, 38, 18, 34, 22, 16, 28, 24, 32, 20, 27][v],
        params: baseParams({
          kind: v === 6 ? 'cluster' : 'pool',
          linger: [3, 4, 5, 3, 4, 2, 3, 6, 3, 5, 4, 3][v],
          count: v === 6 ? 4 : 1,
          spread: v === 6 ? 16 : 0,
          child: 'napalm',
          gravity: [0.95, 1, 1.05, 0.9, 1.1, 0.85, 1, 1,15, 0.92, 1.08, 0.88, 1][v],
          speed: [1, 0.95, 0.9, 1.05, 0.92, 1.08, 1, 0.86, 1.02, 0.94, 1.1, 1][v],
        }),
      }
    case 'beam':
      return {
        damage: [28, 22, 24, 18, 16, 34, 20, 30, 14, 32, 26, 36][v],
        radius: [6, 10, 5, 14, 7, 4, 9, 6, 8, 5, 7, 4][v],
        params: baseParams({
          kind: ['line', 'sweep', 'pierce', 'wide', 'pulse', 'line', 'sweep', 'pierce', 'lattice', 'line', 'wide', 'focus'][v],
          count: [1, 3, 1, 1, 3, 1, 5, 1, 3, 1, 1, 1][v],
          spread: [0, 8, 0, 0, 0, 0, 6, 0, 7, 0, 0, 0][v],
          force: [1, 0.85, 1.35, 0.7, 0.8, 1.15, 0.75, 1.25, 0.7, 1.1, 0.9, 1.3][v],
          dig: [40, 30, 80, 24, 36, 55, 28, 90, 26, 48, 34, 60][v],
        }),
      }
    case 'stream':
      return {
        damage: [12, 10, 11, 9, 13, 8, 7, 12, 9, 8, 10, 11][v],
        radius: [10, 9, 11, 8, 12, 8, 7, 9, 8, 8, 10, 9][v],
        params: baseParams({
          kind: 'stream',
          count: [4, 5, 6, 7, 5, 8, 9, 4, 6, 8, 8, 6][v],
          spread: [6, 4, 8, 10, 5, 14, 12, 7, 9, 16, 6, 8][v],
          gravity: [1, 0.95, 1.05, 0.9, 1, 0.85, 1.1, 0.8, 1, 0.75, 1.05, 0.92][v],
          speed: [1.05, 1.1, 1, 1.12, 0.95, 1.15, 1.08, 1.2, 1.05, 1.18, 1, 1.1][v],
          bounces: v === 8 ? 1 : 0,
          dig: v === 7 ? 24 : 0,
        }),
      }
    case 'seeker':
      return {
        damage: [26, 24, 28, 22, 30, 25, 23, 27, 21, 29, 32, 24][v],
        radius: [16, 15, 17, 14, 18, 16, 15, 16, 14, 18, 17, 15][v],
        params: baseParams({
          kind: ['direct', 'loft', 'dive', 'eager', 'direct', 'loft', 'dive', 'eager', 'direct', 'loft', 'eager', 'direct'][v],
          homing: [1.6, 1.15, 2.4, 3.1, 1.4, 1.05, 2.1, 2.8, 1.7, 1.25, 3.4, 1.9][v],
          homingDelay: [0, 0.35, 0.55, 0, 0.1, 0.45, 0.7, 0, 0.15, 0.4, 0, 0.2][v],
          gravity: [0.85, 0.55, 0.95, 0.75, 0.9, 0.5, 1, 0.7, 0.88, 0.48, 0.8, 0.92][v],
          speed: [0.95, 1.05, 0.9, 1.1, 0.92, 1, 0.88, 1.12, 0.94, 1.08, 1.15, 1][v],
          wind: 0.45,
        }),
      }
    case 'airstrike':
      return {
        damage: [22, 18, 20, 16, 14, 24, 28, 17, 12, 15, 11, 26][v],
        radius: [18, 16, 17, 14, 13, 20, 22, 15, 12, 14, 11, 20][v],
        params: baseParams({
          kind: 'sky',
          pattern: ['line', 'line', 'cross', 'chevron', 'walk', 'dense', 'line', 'cross', 'random', 'chevron', 'dense', 'line'][v],
          count: [4, 6, 5, 5, 6, 7, 3, 5, 8, 5, 9, 4][v],
          spread: [18, 16, 22, 20, 26, 10, 14, 28, 34, 18, 12, 12][v],
          linger: v === 5 ? 2 : 0,
        }),
      }
    case 'lightning':
      return {
        damage: [30, 26, 18, 22, 34, 24, 16, 28, 20, 32, 27, 25][v],
        radius: [22, 28, 36, 30, 16, 34, 40, 18, 26, 20, 24, 33][v],
        params: baseParams({
          kind: ['bolt', 'chain', 'sheet', 'storm', 'bolt', 'chain', 'sheet', 'bolt', 'storm', 'chain', 'bolt', 'storm'][v],
          count: [1, 3, 1, 4, 1, 4, 1, 1, 5, 3, 1, 4][v],
          dig: v === 7 ? 36 : 8,
          force: [1, 1.1, 0.7, 0.9, 1.2, 1.15, 0.65, 1, 0.85, 1.25, 1.05, 1][v],
          gravity: 1.4,
          speed: 1.25,
        }),
      }
    case 'vortex':
      return {
        damage: [20, 18, 22, 16, 14, 19, 24, 17, 21, 26, 23, 15][v],
        radius: [32, 28, 36, 30, 42, 34, 26, 38, 33, 24, 30, 44][v],
        params: baseParams({
          kind: ['swirl', 'pull', 'lens', 'swirl', 'orbit', 'drain', 'pull', 'spiral', 'heavy', 'core', 'pull', 'loaf'][v],
          force: [20, 48, 16, 24, 18, 30, 70, 22, 36, 40, 56, 14][v],
          gravity: [0.7, 0.85, 0.6, 0.75, 0.5, 0.8, 0.9, 0.65, 1.1, 0.95, 0.85, 1.2][v],
          speed: [0.9, 0.95, 1, 0.85, 1.05, 0.9, 0.8, 1, 0.75, 0.88, 0.92, 0.7][v],
          quake: v === 8 ? 8 : 0,
        }),
      }
    case 'utility':
      return {
        damage: [0, 0, 0, 0, 0, 0, 12, 0, 18, 0, 0, 0][v],
        radius: [0, 0, 0, 0, 0, 18, 14, 0, 16, 0, 0, 0][v],
        params: baseParams({
          kind: ['shield', 'mend', 'march', 'gale', 'calm', 'blink', 'flare', 'anchor', 'syphon', 'overcharge', 'smoke', 'primer'][v],
          force: [48, 28, 2, 38, 0, 200, 14, 1, 18, 1.35, 14, 1][v],
        }),
      }
    case 'slurry':
      return {
        damage: [8, 10, 7, 6, 9, 8, 12, 14, 7, 11, 9, 16][v],
        radius: [30, 36, 44, 22, 38, 28, 26, 24, 34, 40, 32, 27][v],
        params: baseParams({
          kind: 'mud',
          linger: [2, 3, 3, 2, 4, 2, 2, 3, 3, 4, 5, 2][v],
          force: [3, 4, 5, 2, 4, 3, 3, 3, 4, 5, 6, 3][v],
          gravity: 1.05,
          speed: 0.92,
        }),
      }
    case 'frost':
      return {
        damage: [10, 8, 14, 6, 16, 9, 18, 8, 7, 15, 11, 12][v],
        radius: [26, 40, 30, 34, 22, 36, 24, 32, 44, 20, 28, 33][v],
        params: baseParams({
          kind: [2, 6, 10].includes(v) ? 'shatter' : 'glaze',
          linger: 4,
          gravity: [0.9, 0.85, 1, 0.95, 1.05, 0.8, 1, 0.92, 0.75, 1.1, 0.96, 0.88][v],
        }),
      }
    case 'fuse': {
      const mine = v % 3 === 0
      return {
        damage: [30, 28, 26, 32, 24, 34, 22, 30, 27, 33, 29, 36][v],
        radius: [20, 22, 24, 18, 26, 23, 16, 21, 19, 25, 22, 28][v],
        params: baseParams({
          kind: mine ? 'mine' : 'timer',
          fuse: mine ? 0 : [0.7, 1.15, 1.5][v % 3],
          proximity: mine ? 26 + v * 2 : 0,
          linger: mine ? 3 : 0,
          gravity: 1,
          speed: 0.96,
        }),
      }
    }
    case 'portal':
      return {
        damage: [4, 4, 8, 4, 2, 6, 4, 3, 2, 5, 10, 12][v],
        radius: [16, 18, 30, 22, 14, 20, 18, 12, 16, 18, 26, 28][v],
        params: baseParams({
          kind: ['gate', 'gate', 'banish', 'gate', 'step', 'banish', 'gate', 'gate', 'step', 'gate', 'banish', 'banish'][v],
          linger: [4, 3, 0, 5, 0, 0, 6, 3, 0, 4, 0, 0][v],
          force: [70, 90, 120, 80, 160, 90, 100, 60, 130, 110, 80, 140][v],
          gravity: 0.9,
          speed: 1,
        }),
      }
    case 'magnet':
      return {
        damage: [8, 6, 7, 10, 8, 12, 9, 6, 14, 11, 16, 7][v],
        radius: [18, 16, 20, 22, 18, 14, 24, 28, 16, 20, 18, 22][v],
        params: baseParams({
          kind: ['pull', 'pull', 'push', 'pull', 'push', 'pull', 'pull', 'push', 'lift', 'pull', 'lift', 'push'][v],
          force: [56, 36, 48, 72, 64, 40, 50, 30, 24, 80, 28, 44][v],
          gravity: 1.1,
          speed: 0.95,
          dig: v === 8 || v === 10 ? 20 : 0,
        }),
      }
    case 'mirror':
      return {
        damage: [0, 0, 0, 0, 0, 0, 0, 0, 8, 0, 0, 0][v],
        radius: [0, 0, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0][v],
        params: baseParams({
          kind: 'reflect',
          force: [0.7, 0.85, 0.6, 0.9, 0.5, 0.75, 0.8, 0.65, 0.55, 0.72, 0.95, 0.78][v],
          count: v === 7 ? 2 : 1,
          linger: v === 2 ? 18 : 0,
        }),
      }
    case 'briar':
      return {
        damage: [8, 10, 7, 9, 11, 6, 8, 7, 12, 14, 9, 10][v],
        radius: [18, 22, 16, 26, 20, 24, 18, 30, 16, 14, 22, 20][v],
        params: baseParams({
          kind: 'seed',
          linger: [3, 4, 3, 4, 3, 5, 3, 3, 2, 2, 4, 4][v],
          force: [7, 8, 6, 7, 9, 5, 8, 6, 10, 12, 7, 9][v],
          gravity: 0.95,
        }),
      }
    case 'acid':
      return {
        damage: [10, 8, 7, 12, 9, 6, 11, 8, 14, 9, 13, 10][v],
        radius: [24, 28, 36, 20, 30, 22, 18, 26, 16, 32, 21, 34][v],
        params: baseParams({
          kind: 'etch',
          linger: [4, 5, 5, 3, 4, 4, 3, 5, 3, 4, 4, 5][v],
          force: [18, 16, 14, 22, 15, 12, 20, 14, 26, 13, 18, 16][v],
          gravity: 1,
          speed: 0.94,
        }),
      }
    case 'quake':
      return {
        damage: [16, 18, 14, 20, 15, 12, 17, 19, 13, 22, 18, 11][v],
        radius: [48, 56, 40, 36, 52, 60, 44, 50, 58, 34, 64, 46][v],
        params: baseParams({
          kind: 'slip',
          quake: [10, 14, 12, 8, 16, 18, 11, 15, 13, 9, 20, 12][v],
          gravity: 1.15,
          speed: 0.9,
          force: [8, 10, 9, 7, 12, 14, 8, 11, 10, 6, 16, 9][v],
        }),
      }
    case 'meteor':
      return {
        damage: [34, 22, 26, 30, 14, 20, 16, 40, 24, 28, 12, 32][v],
        radius: [22, 16, 18, 20, 12, 17, 13, 26, 16, 19, 11, 23][v],
        params: baseParams({
          kind: 'fall',
          pattern: ['one', 'row', 'row', 'rock', 'hail', 'fire', 'scatter', 'one', 'rock', 'pad', 'hail', 'one'][v],
          count: [1, 3, 4, 2, 7, 3, 6, 1, 3, 2, 8, 1][v],
          spread: [0, 16, 18, 12, 22, 14, 30, 0, 14, 10, 20, 0][v],
          linger: v === 5 ? 3 : 0,
          gravity: 0.55,
          speed: 0.4,
        }),
      }
    default:
      return { damage: 10, radius: 12, params: baseParams() }
  }
}

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function assignPacks(): { cat: string; v: number; pack: string }[] {
  const cats = CATEGORIES.map((c) => c.id)
  const packs = PACKS.map((p) => p.id)
  const remaining: Record<string, number> = {}
  for (const c of cats) remaining[c] = 12
  const slots: Record<string, number> = {}
  for (const p of packs) slots[p] = 20
  const themed: Record<string, number> = {}
  for (const p of packs) themed[p] = 0
  const out: { cat: string; v: number; pack: string }[] = []
  const variant: Record<string, number> = {}
  for (const c of cats) variant[c] = 0

  const take = (pack: string, cat: string) => {
    remaining[cat]--
    slots[pack]--
    out.push({ cat, v: variant[cat]++, pack })
  }

  let progress = true
  while (progress) {
    progress = false
    for (const p of packs) {
      if (slots[p] <= 4 || themed[p] >= 16) continue
      const cat = THEME[p].find((c) => remaining[c] > 0)
      if (!cat) continue
      take(p, cat)
      themed[p]++
      progress = true
    }
  }
  for (const p of packs) {
    while (slots[p] > 0) {
      let cat = THEME[p].find((c) => remaining[c] > 0)
      if (!cat) cat = cats.find((c) => remaining[c] > 0)
      if (!cat) break
      take(p, cat)
    }
  }
  for (const c of cats) {
    if (remaining[c] !== 0) throw new Error(`category ${c} left ${remaining[c]}`)
  }
  for (const p of packs) {
    if (slots[p] !== 0) throw new Error(`pack ${p} left ${slots[p]}`)
  }
  return out
}

const usedLooks = new Set<string>()

function pickLook(cat: string, v: number): WeaponVisual {
  const look = LOOK[cat]
  let k = 0
  while (k < 500) {
    const shapes = look.shapes
    const shape = k < shapes.length * 3 ? shapes[(v + k) % shapes.length] : shapes[(v * 3 + k) % shapes.length]
    const trail = look.trails[(v + k * 2) % look.trails.length]
    const impact = look.impacts[(v + Math.floor(k / 2)) % look.impacts.length]
    const mark = (v * 3 + k) % 8
    const scale = [0.72, 0.86, 1, 1.14, 1.32, 1.52, 0.94, 1.22][(v + k) % 8]
    const key = `${shape}|${trail}|${impact}|${mark}|${scale}`
    if (!usedLooks.has(key)) {
      usedLooks.add(key)
      const primary = hsl(look.hue + v * 9 + k * 5, 58 + (v % 4) * 8, 46 + (v % 3) * 7)
      const accent = hsl(look.hue + 28 + v * 13, 72, 74)
      return {
        shape,
        mark,
        trail,
        impact,
        primary,
        accent,
        glow: 0.45 + (v % 5) * 0.1,
        scale,
        spin: ((v % 2 === 0 ? 1 : -1) * (0.6 + (v % 4) * 0.35)),
        distort: look.distort,
      }
    }
    k++
  }
  throw new Error(`no unique look for ${cat} ${v}`)
}

function describe(cat: string, v: number, params: WeaponParams, damage: number, radius: number): string {
  const flavor = FLAVOR[cat][v]
  const bits = [flavor]
  if (cat === 'utility' || cat === 'mirror') return flavor
  bits.push(`${damage} bite, ${radius} reach.`)
  if (params.airburst) bits.push('Bursts at the apex.')
  if (params.dig > 40 && cat !== 'beam') bits.push(params.shoring ? 'Shores the bore with rock.' : 'The bore collapses behind it.')
  if (params.roll > 0) bits.push(`Rolls about ${params.roll} paces.`)
  if (params.bounces > 0) bits.push(`${params.bounces} bounces.`)
  if (params.linger > 0 && (cat === 'napalm' || cat === 'briar' || cat === 'acid' || cat === 'fuse' || cat === 'frost' || cat === 'portal')) {
    bits.push(`Lingers ${params.linger} turn${params.linger === 1 ? '' : 's'}.`)
  }
  if (params.count > 1 && cat !== 'beam') bits.push(`${params.count} pieces.`)
  if (params.homing > 2.4) bits.push('Turns hard.')
  if (params.gravity < 0.6) bits.push('The arc is long and light.')
  if (params.gravity > 1.2) bits.push('It falls like it means it.')
  return bits.join(' ')
}

function build(): Weapon[] {
  const assigned = assignPacks()
  const byCat = new Map<string, { v: number; pack: string }[]>()
  for (const row of assigned) {
    const list = byCat.get(row.cat) ?? []
    list.push({ v: row.v, pack: row.pack })
    byCat.set(row.cat, list)
  }
  const weapons: Weapon[] = []
  for (const cat of CATEGORIES.map((c) => c.id)) {
    const rows = (byCat.get(cat) ?? []).sort((a, b) => a.v - b.v)
    if (rows.length !== 12) throw new Error(`${cat} has ${rows.length}`)
    for (const row of rows) {
      const name = NAMES[cat][row.v]
      const rec = recipe(cat, row.v)
      const visual = pickLook(cat, row.v)
      const look = LOOK[cat]
      weapons.push({
        id: slug(name),
        name,
        pack: row.pack,
        category: cat,
        blurb: describe(cat, row.v, rec.params, rec.damage, rec.radius),
        damage: rec.damage,
        radius: rec.radius,
        behavior: cat,
        params: rec.params,
        visual,
        sound: {
          fire: look.fire,
          impact: look.boom,
          pitch: Math.round((0.68 + (row.v % 8) * 0.055 + (cat.length % 5) * 0.02) * 1000) / 1000,
        },
      })
    }
  }
  return weapons
}

export const WEAPONS: Weapon[] = build()

const BY_ID = new Map(WEAPONS.map((w) => [w.id, w]))

export function getWeapon(id: string): Weapon {
  const w = BY_ID.get(id)
  if (!w) throw new Error(`unknown weapon ${id}`)
  return w
}

export function isSelfCast(w: Weapon): boolean {
  if (w.behavior === 'mirror') return true
  if (w.behavior !== 'utility') return false
  return ['shield', 'mend', 'march', 'gale', 'calm', 'anchor', 'overcharge', 'smoke', 'primer'].includes(w.params.kind)
}

export function defaultSettings(over: Partial<Settings> = {}): Settings {
  return {
    weaponsEach: 6,
    rounds: 5,
    moveTokens: 4,
    packs: PACKS.map((p) => p.id),
    categories: CATEGORIES.map((c) => c.id),
    randomDraft: false,
    biome: 'dusk' as BiomeId,
    visuals: 'full',
    playerOne: 'Ada',
    playerTwo: 'Bo',
    ...over,
  }
}

export function filterWeapons(settings: Pick<Settings, 'packs' | 'categories'>): Weapon[] {
  const packs = new Set(settings.packs)
  const cats = new Set(settings.categories)
  return WEAPONS.filter((w) => packs.has(w.pack) && cats.has(w.category))
}

export function arsenalStats() {
  const packs: Record<string, number> = {}
  const cats: Record<string, number> = {}
  const keys = new Set<string>()
  const ids = new Set<string>()
  const names = new Set<string>()
  for (const w of WEAPONS) {
    packs[w.pack] = (packs[w.pack] ?? 0) + 1
    cats[w.category] = (cats[w.category] ?? 0) + 1
    ids.add(w.id)
    names.add(w.name)
    keys.add(`${w.visual.shape}|${w.visual.trail}|${w.visual.impact}|${w.visual.mark}|${w.visual.scale}`)
  }
  return { count: WEAPONS.length, packs, cats, uniqueIds: ids.size, uniqueNames: names.size, uniqueLooks: keys.size }
}
