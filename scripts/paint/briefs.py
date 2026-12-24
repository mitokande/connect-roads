"""What every painting in assets/source/paint/ was asked to be.

The game's painted look comes from two pictures it already had: the icon's toy town
seen from above (icon-art.png) and the store landscape (feature-art.png). Every brief
hands the painter one of them as the reference and asks for the same hand, which is
what keeps some hundred and fifty separate things looking like one box of toys.

A sheet is nine objects at once rather than one each: they come out lit alike and at
one scale, and it is a ninth of the painting. Shadows are asked for by nobody — cut.py
casts them, so they all fall the same way.
"""
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = os.path.join(ROOT, "assets", "source")
ICON = os.path.join(SOURCE, "icon-art.png")
FEATURE = os.path.join(SOURCE, "feature-art.png")
# Sheets painted early that later ones copy.
VILLAGE = os.path.join(SOURCE, "paint", "town-village.webp")
UI = os.path.join(SOURCE, "paint", "ui.webp")

HAND = ("Style: exactly the painted toy-town look of the reference image — soft digital gouache with smooth airbrushed shading, "
        "a thin darker outline in the object's own hue, rounded chunky toy proportions, saturated cheerful colours, light from the top left. ")
ABOVE = "View: the same three-quarter bird's-eye view from above as the little houses and trees in the reference. "
SIDE = "View: straight from the side at eye level, like toys standing on a shelf. "
FRONT = "View: straight from the front. "
GLOSS = ("Style: glossy painted toy-like game icons matching the reference images — smooth airbrushed shading, a thin darker outline "
         "in the object's own hue, a soft highlight at the top left, chunky rounded shapes. ")


def sheet(items, view=ABOVE, hand=None):
    """Nine objects on a clear sheet, three by three, for cut.py to find and cut out."""
    assert len(items) == 9, len(items)
    return ("A sprite sheet on a fully transparent background: exactly 9 separate objects in a strict 3 by 3 grid, evenly spaced, "
            "each centred in its own cell, all about the same size, wide empty gaps between them, nothing touching or overlapping, nothing cropped. "
            "No background, no grass around the objects, no cast shadows on the ground, no grid lines, no labels, no text, no road. "
            + (hand or HAND) + view + "The objects, in reading order: "
            + "; ".join(f"{i + 1}) {t}" for i, t in enumerate(items)) + ".")


def back(scene):
    """A region's landscape. The horizon is asked for at one height so the pictures are
    interchangeable; where it really came out is measured, in horizons.json."""
    return ("A tall portrait background painting for a cheerful children's puzzle game. Style: exactly the painted look of the reference image's landscape — "
            "soft digital gouache, smooth airbrushed gradients, rounded gentle shapes, atmospheric haze in the distance. Side-on landscape view, soft light from the top left. "
            "Composition, very important: the horizon is HIGH, at 28 percent of the height measured from the top. Above it there is only plain empty sky, a perfectly smooth even "
            "gradient from side to side, with no sun, no sun rays, no glow, no moon and no clouds. The landmarks stand on the horizon near the left third and the right third, "
            "pale and hazy with distance, no taller than 11 percent of the picture height. Everything below the horizon, almost three quarters of the picture, is land: "
            "three or four broad soft overlapping rolling layers coming towards the viewer, each a little richer in colour than the one behind, with sparse gentle detail near the left and right edges "
            "and a calm empty middle. No board, no tray, no road, no path, no cars, no people, no animals, no text, no border, no large foreground objects. Scene: " + scene)


# name -> the brief, its reference pictures, its shape, and whether it is cut out.
JOBS = {}


def town(name, *items):
    JOBS["town-" + name] = {"brief": sheet(items), "refs": [ICON] if name == "village" else [ICON, VILLAGE], "clear": True}


def props(name, *items):
    JOBS["props-" + name] = {"brief": sheet(items, SIDE), "refs": [ICON], "clear": True}


def backdrop(name, scene):
    JOBS["back-" + name] = {"brief": back(scene), "refs": [FEATURE], "shape": "tall"}


town("village",
    "a cottage with a red tiled roof, cream walls, a chimney and a small door",
    "a cottage with a blue tiled roof and yellow walls",
    "a cottage with a purple tiled roof and white walls",
    "a round stone wishing well with a little wooden roof",
    "a square flower bed full of pink, yellow, white and purple flowers with a low hedge border",
    "a round stone fountain with splashing water",
    "a small shop with an orange roof and a red-and-white striped awning over its window",
    "a small shop with a blue roof and a teal-and-white striped awning over its window",
    "two market stalls with striped canvas canopies and crates of fruit",
)
town("farm",
    "one big round leafy green tree",
    "a pair of round leafy green trees, one bigger than the other",
    "a cluster of three small round leafy green trees",
    "a round garden pond edged with stones, with lily pads",
    "a red wooden barn with a white-trimmed door and a round silver silo beside it",
    "three round golden hay bales",
    "a square ploughed vegetable plot with four neat rows of green crops in brown soil",
    "two fluffy white sheep with dark faces",
    "two apple trees full of red apples with a wicker basket of apples between them",
)
town("city",
    "a terrace of three narrow town houses shoulder to shoulder with orange, blue and yellow fronts",
    "a terrace of three narrow town houses shoulder to shoulder with pink, teal and cream fronts",
    "a small square stone-walled canal basin of blue water with a red rowing boat floating in it",
    "a short stubby blue-glass skyscraper toy",
    "a short stubby cream stone art-deco skyscraper toy with a round wooden water tank on its roof",
    "a short stubby white modern apartment tower toy with a green roof garden and balconies",
    "a low square office building toy whose flat roof is a helipad marked with a white circle and a big white H",
    "three striped yellow-and-white wooden beehives with a honey jar",
    "a patch of four fat orange pumpkins with curly green vines",
)
town("mountain",
    "three dark green pine trees of different heights",
    "two dark green pine trees and a cut tree stump",
    "a group of three rounded pale grey boulders with patches of moss",
    "two rounded warm-grey boulders with a small fern",
    "a small clear blue mountain pool edged with stones and reeds",
    "a log cabin with a green roof and a stone chimney",
    "a small A-frame wooden cabin with a red roof",
    "a group of dark brown volcanic rocks with glowing orange lava cracks",
    "a round turquoise hot spring ringed with rocks, with two small solid white cartoon steam curls",
)
town("coast",
    "two beach huts side by side, one striped pink and white, one striped blue and white, on a small patch of sand",
    "two beach huts side by side, one mint green, one sunny yellow, on a small patch of sand",
    "a small red-and-white striped lighthouse on a rock",
    "a little sailing boat with a white sail and a red hull on a small round patch of blue water",
    "a wooden rowing boat with a yellow stripe on a small round patch of blue water",
    "a red-and-white beach parasol with a striped towel and a beach ball on a small patch of sand",
    "two leaning palm trees with coconuts on a small patch of sand",
    "a thatched bamboo tiki hut with an open front",
    "a small turquoise lagoon ringed with sand, with a tiny palm tree beside it",
)
town("warmcold",
    "a small two-storey tan adobe house with wooden beams and a turquoise door",
    "a small round-cornered terracotta adobe house with a clay oven beside it",
    "a tall green saguaro cactus with a pink flower and two small round cacti at its foot",
    "a small red layered sandstone mesa rock",
    "a small blue desert oasis pool with a palm tree and reeds",
    "a wooden alpine chalet with a thick layer of snow on its roof",
    "three pine trees heavily covered in snow",
    "a cheerful snowman with a red scarf, a top hat and a carrot nose",
    "a small oval ice rink with low snow banks round it and two crossed skate trails in the ice",
)
town("east",
    "a small frozen pale-blue pond with snowy banks and a few cracks in the ice",
    "three rounded boulders capped with snow",
    "a cosy old-town house at night with warmly glowing yellow windows, a dark red tiled roof and a string of round red paper lanterns",
    "a cosy old-town house at night with warmly glowing yellow windows, a dark blue tiled roof and a string of round orange paper lanterns",
    "two ornate wooden lamp posts each hung with a glowing round orange paper lantern",
    "a sturdy dark-brown stone cottage with a slate-red roof and glowing orange windows",
    "one big round cherry tree in full pink blossom",
    "a pair of small cherry trees in pink blossom with fallen petals at their feet",
    "a small Japanese teahouse with a curved teal roof and paper screen walls",
)
town("castle",
    "a koi pond with orange fish, stones round it and a small red arched bridge over it",
    "a round pale stone castle turret with a blue cone roof and a small flag",
    "a round pale stone castle turret with a red cone roof and a small flag",
    "a square pale stone castle keep with battlements, an arched wooden gate and two purple banners",
    "a square green hedge maze seen from above with clear winding passages",
    "a small wooden windmill with four white sails",
    "a small white village chapel with a red roof and a little bell tower",
    "a low cluster of three round green bushes with small white flowers",
    "a small loose patch of wild flowers, yellow, white and pink, with leaves",
)

props("a",
    "a short stretch of wooden farm fence with daisies growing at its foot",
    "a fluffy white sheep standing beside a round golden hay bale",
    "a short stretch of white picket fence with a pink flowering bush",
    "a red post-box on a wooden post beside a white flowering bush",
    "a stack of wooden crates full of red apples, oranges and green cabbages",
    "a market stall with a red-and-white striped awning and baskets of fruit",
    "an old-fashioned dark green street lamp beside a short black iron railing",
    "a clump of tall reeds and bulrushes with a small yellow duck beside it",
    "a red fire hydrant beside a street lamp",
)
props("b",
    "a green park bench beside a small round clipped tree in a pot",
    "a pine tree with two mossy grey boulders at its foot",
    "a wooden signpost with two blank arrow boards beside a small pine tree",
    "a string of small colourful prayer flags between two wooden poles",
    "a stone cairn of six balanced flat stones",
    "a blue bucket and red spade beside a sandcastle and a starfish",
    "a red-and-white striped beach umbrella over a folding deck chair",
    "an apple tree full of red apples",
    "a wooden wheelbarrow full of pumpkins",
)
props("c",
    "a tall green saguaro cactus with two arms and a small round cactus at its foot",
    "a red sandstone boulder with a cow skull and a dry tumbleweed",
    "a curved palm tree with coconuts",
    "two bamboo tiki torches with flames beside a big tropical leaf plant with a pink hibiscus flower",
    "a cheerful snowman with a red scarf and top hat",
    "a snow-covered pine tree beside a wooden sledge",
    "a wooden post hung with three glowing red and orange paper lanterns",
    "a stack of glowing round paper lanterns beside a potted bonsai tree",
    "a heap of dark volcanic rocks with glowing orange lava cracks",
)
props("d",
    "a small steaming volcanic vent in a mound of brown rock with a puff of white steam",
    "a cherry tree in full pink blossom",
    "a grey Japanese stone lantern beside a pink azalea bush",
    "a stretch of pale stone castle wall with battlements and a red banner",
    "a round pale stone castle tower with a blue cone roof and a flag",
    "a round leafy green bush with small white flowers",
    "a tuft of tall green grass with yellow wild flowers",
    "three round golden sunflowers on tall stems",
    "two mossy grey boulders with a fern",
)

JOBS["sky"] = {"brief": sheet([
    "a hot-air balloon with wide red and cream stripes and a wicker basket",
    "a hot-air balloon with wide yellow and blue stripes and a wicker basket",
    "a small red-and-white propeller plane flying to the right, towing a blank cream banner behind it on a rope",
    "a golden-brown eagle gliding to the right with wings spread",
    "a paraglider: a curved red, yellow and blue canopy with a tiny pilot hanging below it on lines",
    "a red cable-car gondola with windows, with its hanger arm and wheel on top and no cable",
    "a glowing orange paper sky lantern with a flame at its open bottom",
    "a small friendly green dragon with a yellow belly flying to the right, wings raised",
    "a pink-and-white diamond kite with a tail of small bows",
], SIDE), "refs": [ICON], "clear": True}
JOBS["air"] = {"brief": ("A sprite sheet on a fully transparent background: exactly 4 separate objects in a strict 2 by 2 grid, each centred in its own cell, wide empty gaps, nothing touching, nothing cropped. No text, no background. "
    "Style: exactly the soft airbrushed clouds of the reference image — white and rounded, with pale blue shading on the underside and soft but clearly defined edges, no outline. "
    "The objects, in reading order: 1) a big puffy white cumulus cloud with a flat bottom; 2) a wide low white cloud with three soft bumps; 3) a small round white cloud with two bumps; 4) a pale golden crescent moon, softly shaded, with a few gentle craters."), "refs": [FEATURE], "clear": True}
JOBS["ui"] = {"brief": sheet([
    "a plump red heart",
    "a plump golden five-pointed star with rounded points",
    "a glowing yellow lightbulb with a grey screw base",
    "a folded paper road map with a red route line and a pin",
    "a tear-off calendar page with a red top and no numbers or letters",
    "a closed golden padlock",
    "a crossed hammer and wrench with orange handles",
    "a red toy car seen from the side",
    "a black-and-white chequered flag waving on a dark pole",
], FRONT, GLOSS), "refs": [ICON], "clear": True}
JOBS["ui2"] = {"brief": sheet([
    "a plump red heart broken into two halves by a zigzag crack",
    "a cheerful orange and yellow flame",
    "a chunky blue-grey cog wheel",
    "a dark blue film clapperboard with a white play triangle on it",
    "a yellow magic wand with a star tip and two small sparkles",
    "a white cartoon glove hand with the index finger pointing straight up, the other fingers curled, with an orange cuff",
    "a cosy red-roofed cottage",
    "a golden trophy cup with a star on it",
    "a white question mark on a round teal badge",
], FRONT, GLOSS), "refs": [ICON, UI], "clear": True}

# White, so the game can tint it: one painting is every car in the garage.
JOBS["car"] = {"brief": (
    "A single toy car on a fully transparent background, seen from directly straight above (perfect top-down plan view, no perspective, no tilt, no sides visible), "
    "pointing exactly to the right, perfectly horizontal and symmetrical about its horizontal axis. The body paint is plain pure white all over, including the bonnet, "
    "roof panel and boot, with soft grey shading so it can be tinted later. Rounded chunky beetle-like toy proportions, about 1.6 times as long as wide. "
    "Dark navy glass windscreen near the right, dark rear window near the left, slim dark side windows, two warm yellow headlamps at the right end, "
    "two red tail lamps at the left end, four dark tyres peeking out slightly at the sides. Style: the smooth painted toy look of the car in the reference image, "
    "with a thin dark outline. No shadow, no ground, no text."), "refs": [ICON], "shape": "landscape", "clear": True}

backdrop("classic",
    "a sunny green countryside: a small red-roofed cottage among round trees on the left of the horizon and a few round trees and hedgerows on the right, below them soft green meadows and hills, under a clear blue sky.")
backdrop("meadow",
    "sunny green farmland: white windmills and a small red-roofed farmhouse on the horizon, hedgerows and round trees, below them pale striped crop fields and soft green meadows, under a clear blue sky.")
backdrop("village",
    "a sweet green village: a church spire and a cluster of cottages on the horizon among round trees, below them soft bright green meadows with a hedgerow and a few garden flowers at the edges, under a pale clear blue sky.")
backdrop("market",
    "an old market town in warm light: a row of stepped gabled houses and a clock tower on the horizon, below them yellow-green meadows with a few orchards at the edges, the sky blue at the top turning to pale peach at the horizon.")
backdrop("riverside",
    "a riverside city: a long many-arched stone bridge and rows of tall canal houses on the horizon with a calm blue river in front of them, below that soft green river banks with willows and reeds at the edges, under a clear blue sky.")
backdrop("metropolis",
    "a big city: a hazy blue skyline of rounded skyscrapers on the horizon, below it green city parkland with clipped round trees at the edges, the sky blue at the top turning to pale warm peach at the horizon.")
backdrop("pass",
    "a high mountain pass: big blue-grey mountains with snowy tops on the horizon, below them pine forest edges and alpine green meadows with a few pale boulders at the edges, under a deep clear blue sky.")
backdrop("summit",
    "a mountain summit above the clouds: distant blue-violet peaks rising out of a sea of soft cloud on the horizon, below them layer upon layer of soft white and pale lilac cloud banks filling the whole lower part, under a periwinkle-blue sky.")
backdrop("harbour",
    "a seaside harbour: a red-and-white lighthouse on a headland at the left and small sailing boats at the right on a calm blue sea at the horizon, below the sea a pale sandy beach, then low green dunes with beach grass at the edges, under a bright clear blue sky.")
backdrop("orchard",
    "autumn orchard hills: neat rows of round orange and green fruit trees and a small barn on the horizon, below them golden olive-green hills with rows of small trees at the edges, the sky soft blue at the top turning to warm honey yellow at the horizon.")
backdrop("canyon",
    "a desert canyon at sunset: hazy red sandstone mesas and a natural rock arch on the horizon, below them layers of ochre, sand and terracotta dunes with a few cacti at the edges, the sky coral orange at the top turning to pale yellow at the horizon.")
backdrop("isles",
    "tropical islands: two small hazy green islands with palm trees on a turquoise sea at the horizon, below the sea a curved pale golden beach, then lush bright green tropical land with big leaves at the edges, under a bright cyan sky.")
backdrop("frost",
    "a snowy valley: icy pale-blue mountains and tiny snow-covered chalets on the horizon, below them smooth rolling snowfields in white and very pale blue with a few snowy pine trees at the edges, under a pale wintry blue sky.")
backdrop("lantern",
    "an old lantern-lit town at night: dark silhouettes of curved-roof houses with tiny glowing yellow windows and strings of small glowing orange lanterns on the horizon, below them dark blue-green night hills with a few tiny warm lights at the edges, the sky deep indigo at the top turning to violet-blue at the horizon, no stars.")
backdrop("ember",
    "volcano country at dusk: a dark volcano with a softly glowing crater and a thin lava stream on the horizon, below it layers of warm brown and charcoal rolling hills with a few faint glowing orange cracks at the edges, the sky dusky plum at the top turning to glowing apricot at the horizon.")
backdrop("blossom",
    "a spring valley in Japan: a red pagoda and a snow-capped rounded mountain on the horizon among pink cherry trees, below them soft fresh green hills with pink blossoming trees at the edges, the sky pale periwinkle blue at the top turning to soft pink at the horizon.")
backdrop("castle",
    "a fairy-tale kingdom in golden evening light: a hazy castle with many blue cone-roofed towers on a hill on the horizon, below it rich green rolling hills with round trees at the edges, the sky royal blue at the top turning to golden peach at the horizon.")
