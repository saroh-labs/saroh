import type { GymLookId } from "@saroh/block-contract";

/**
 * The five gym templates' photographs (DEC-317): free-licence Unsplash
 * images, copied to Saroh's media bucket and credited to their
 * photographers, as the showcase seeds do (`packages/database/src/seed/showcase/shiksha-photos.ts`). Never
 * Unsplash+; each was looked at before it was chosen, no brand or logo to
 * speak of and no child in the frame, and no photo is in two looks. The
 * alt text says what is in the frame; the coaches are people training or
 * coaching, never a portrait passed off as the named coach.
 *
 * An image carries no credit field, so the credits live here as data.
 */
export interface GymLookPhoto {
    /** Its key on the deployment's media host (`TemplateContext.mediaBase`). */
    key: string;
    alt: string;
    width: number;
    height: number;
    creditName: string;
    creditUrl: string;
    /** The photo's own Unsplash page. */
    page: string;
    /** Where the crop centres, in percent (the board's object-position). */
    focus?: { x: number; y: number };
}

export interface GymLookPhotos {
    /** The full-bleed hero's photo. */
    hero: GymLookPhoto;
    /** One per coach placeholder, in order. */
    coaches: readonly [GymLookPhoto, GymLookPhoto, GymLookPhoto, GymLookPhoto];
    room: readonly GymLookPhoto[];
    closing: GymLookPhoto;
    /**
     * The class cards' photos, in order. Absent, the cards start on the
     * room's photos until the look's own are copied to the media host.
     */
    classes?: readonly GymLookPhoto[];
}

/** An Unsplash photo at 1600 px wide, its height to scale, copied to
 * Saroh's media bucket under `demo/` (as the seeds' demo photos are) so
 * visitors never load it from Unsplash. Each deployment's own bucket holds
 * the copies; the address is made where the template is laid down. */
function photo(
    id: string,
    slug: string,
    height: number,
    alt: string,
    creditName: string,
    username: string,
    focus?: { x: number; y: number },
): GymLookPhoto {
    return {
        key: `demo/${id}.jpg`,
        alt,
        width: 1600,
        height,
        creditName,
        creditUrl: `https://unsplash.com/@${username}`,
        page: `https://unsplash.com/photos/${slug}`,
        ...(focus ? { focus } : {}),
    };
}

export const GYM_LOOK_PHOTOS: Readonly<Record<GymLookId, GymLookPhotos>> = {
    ironworks: {
        hero: photo(
            "photo-1605296867304-46d5465a13f1",
            "9dzWZQWZMdE",
            1067,
            "A lifter grips a loaded barbell, setting up a deadlift in a dark gym",
            "Anastase Maragos",
            "visualsbyroyalz",
            { x: 50, y: 40 },
        ),
        coaches: [
            photo(
                "photo-1758875569256-f37c438cac65",
                "rD0poLlu57M",
                901,
                "A coach watches a woman set up a deadlift by the windows of a strength gym",
                "Vitaly Gariev",
                "silverkblack",
            ),
            photo(
                "photo-1534438097545-a2c22c57f2ad",
                "Oo-rHghLNhA",
                1067,
                "A woman pulls a loaded barbell from the floor in a busy gym",
                "Danielle Cerullo",
                "dncerullo",
            ),
            photo(
                "photo-1772450014622-1c209d012c2e",
                "78E-sY8mVsM",
                2400,
                "A woman grips a loaded barbell at the bottom of a deadlift, eyes forward",
                "Rodrigo Rodrigues | WOLF Λ R T",
                "wolfart32",
            ),
            photo(
                "photo-1630065612426-e03d3fec7348",
                "53JXtipb4-A",
                1067,
                "A man in a turban pushes the handles of a shoulder press machine",
                "Gyan Shahane",
                "gyanoba",
            ),
        ],
        room: [
            photo(
                "photo-1784798228092-659924b1a15b",
                "j4T5z94b8ns",
                1067,
                "An empty power rack and a loaded barbell on the floor, in black and white",
                "Mirko Meister",
                "stillsbymirko",
            ),
            photo(
                "photo-1792602119426-50de30b0c1c1",
                "Or7ttzP3Vtw",
                2126,
                "A long rack of dumbbells running down the gym, in black and white",
                "Aadesh Padave",
                "aadesh19",
            ),
            photo(
                "photo-1792602119496-9bc862728183",
                "9YrkWbxq_Co",
                2126,
                "Plate-loaded machines and weight plates on a rubber floor, in black and white",
                "Aadesh Padave",
                "aadesh19",
            ),
            photo(
                "photo-1775993719568-290840203239",
                "VDL-Dix0U6k",
                1063,
                "A wide gym floor of weight machines and plates under bright ceiling lights",
                "Palak Pitroda",
                "palak_pitroda",
            ),
        ],
        closing: photo(
            "photo-1521804906057-1df8fdb718b7",
            "vqDAUejnwKw",
            1067,
            "A lifter's hands, in wrist wraps, gripping a loaded barbell on the floor",
            "Victor Freitas",
            "victorfreitas",
        ),
    },
    ring: {
        hero: photo(
            "photo-1575747503976-5e6e96a13504",
            "IMBFGamPqYE",
            2347,
            "A boxer in red hand wraps throws a punch, half lit in a dark gym",
            "David Guliciuc",
            "hypefilms",
            { x: 50, y: 40 },
        ),
        coaches: [
            photo(
                "photo-1773289336887-4d25b287f0fe",
                "MCL_AMPQ7IU",
                2400,
                "A kickboxer throws a high kick into the pad his coach holds up",
                "Anastase Maragos",
                "visualsbyroyalz",
            ),
            photo(
                "photo-1529025147382-f2d265c8149c",
                "sf0qE4XehbI",
                1280,
                "A coach leans in to a boxer resting in the corner of the ring, in black and white",
                "Wade Austin Ellis",
                "wadeaustinellis",
            ),
            photo(
                "photo-1791388891306-8bff414568d2",
                "I7auo2RSW3E",
                930,
                "Two fighters stretch facing each other on the mats in front of the cage",
                "Speedy Sandy",
                "fiftymm",
            ),
            photo(
                "photo-1791388891360-0bb918bc2bb3",
                "N3B9HeUPWfM",
                901,
                "A fighter wraps his hands on a bench beside the cage after training",
                "Speedy Sandy",
                "fiftymm",
            ),
        ],
        room: [
            photo(
                "photo-1716307043003-dbe6a5cc496e",
                "TeL4E6S5BQU",
                1067,
                "A boxing ring on a wooden floor with heavy bags hanging around it",
                "Temple Noble Art",
                "templenobleart",
            ),
            photo(
                "photo-1575747515871-2e323827539e",
                "o2zrjlM5s5o",
                891,
                "A boxer alone in a lit ring, posters on the walls behind",
                "David Guliciuc",
                "hypefilms",
            ),
            photo(
                "photo-1557564437-0995702f88fc",
                "gNzqerPFtWs",
                1067,
                "Sandbags and medicine balls against a brick wall under a tall window",
                "Adam Wilson",
                "fourcolourblack",
            ),
            photo(
                "photo-1561532325-7d5231a2dede",
                "4tHbsNGFp18",
                1067,
                "Red boxing gloves and headgear dropped on the canvas of a dark ring",
                "Matthew Payne",
                "matthewapayne",
            ),
        ],
        closing: photo(
            "photo-1555661530-68c8e98db4e6",
            "raZ1Ga6PLr4",
            1067,
            "A fighter winds a red hand wrap round his wrist, close up",
            "Payam Tahery",
            "payam__tahery",
        ),
    },
    flow: {
        hero: photo(
            "photo-1687783615494-b4a1f1af8b58",
            "dwka5DDrnY0",
            1067,
            "A wooden studio in low morning sun, mats and blocks laid out, nobody in it yet",
            "Olga Pukhalskaya",
            "pukhalskaya_olga",
        ),
        coaches: [
            photo(
                "photo-1765872978468-b4c7b28e5622",
                "xd6nyLdNHAk",
                2133,
                "A teacher steadies a student's hip in triangle pose during a class",
                "Sukha Yogashala",
                "sukha_yogashala",
            ),
            photo(
                "photo-1747239069226-55382c570116",
                "aY5uOJ2o96g",
                2263,
                "A woman on a reformer raises one leg into a strap, shelves of balls behind",
                "ROXANA POPOVICI",
                "roxanarxx",
            ),
            photo(
                "photo-1766069339604-d4177198af7e",
                "GPS3LRDL2JY",
                1067,
                "A teacher arches over a seated student's back in a partner stretch on the mats",
                "Sukha Yogashala",
                "sukha_yogashala",
            ),
            photo(
                "photo-1683056255281-e52a141924f0",
                "vpVE1Xk1eR4",
                1067,
                "Students fold forward over their legs in a sunlit class",
                "Jaspinder Singh",
                "jaspindersingh",
            ),
        ],
        room: [
            photo(
                "photo-1792060052578-9dbe661cadbd",
                "3PVTSB6vkM0",
                1200,
                "A long hall with a woven ceiling, rows of cushions and mats on a wooden floor",
                "拾壹",
                "elevenzhaoxing",
            ),
            photo(
                "photo-1792975062842-0120f4697317",
                "DTvhp4ITL-c",
                2405,
                "Mats, bolsters and blocks laid out under a bamboo roof open to the garden",
                "Abiwin Krisna",
                "abiwin",
            ),
            photo(
                "photo-1747238415033-b74eec07eb59",
                "cZ0WYsBFHhs",
                2263,
                "A bright pilates room of reformers under arched mirrors, one woman mid-stretch",
                "ROXANA POPOVICI",
                "roxanarxx",
            ),
        ],
        closing: photo(
            "photo-1506126613408-eca07ce68773",
            "NTyBbu66_SI",
            1861,
            "A woman sits cross-legged in meditation on a wooden floor, the low sun behind her",
            "Jared Rice",
            "jareddrice",
        ),
    },
    pulse: {
        hero: photo(
            "photo-1761882651085-ee5135fef101",
            "pMLaE6C76Ms",
            2625,
            "A dancer caught mid-jump, one knee up, against a bright white wall",
            "Karsten Winegeart",
            "_karsten",
            { x: 50, y: 8 },
        ),
        coaches: [
            photo(
                "photo-1731325632687-51e90609e700",
                "5ai6kpW4NOw",
                901,
                "An instructor leads a class through a plank with a leg raised, the class behind",
                "Jessica Streser",
                "rothaargebirge",
            ),
            photo(
                "photo-1593105722399-0ee263656fdd",
                "OKvKPn3K9J0",
                2400,
                "A dancer raises her arms over her head among a class in a dark studio",
                "Chris Yang",
                "chrisyangchrisfilm",
            ),
            photo(
                "photo-1606903037631-f09fd0bd74b4",
                "2aHSA17X17c",
                2400,
                "A woman drives one knee high mid-jump in a bare studio by tall windows",
                "Julia Rekamie",
                "juliarekamie",
            ),
            photo(
                "photo-1614928228253-dc09cbc3b11c",
                "vOZP2LojrHI",
                1067,
                "A coach demonstrates a floor move to a member beside the treadmills",
                "Sam Moghadam",
                "sammoghadam",
            ),
        ],
        room: [
            photo(
                "photo-1517130038641-a774d04afb3c",
                "3RnkZpDqsEI",
                1067,
                "A class pulls resistance bands overhead under coloured lights",
                "Geert Pieters",
                "shotsbywolf",
            ),
            photo(
                "photo-1787724691124-6d0ad5409b77",
                "9N5DhnS3Rr0",
                901,
                "Six people dance a routine in front of a bright painted wall",
                "Vitaly Gariev",
                "silverkblack",
            ),
            photo(
                "photo-1619107372089-9b05ed524774",
                "Vdx-2lsuhm0",
                1061,
                "A class runs and kicks across a sunlit wooden floor",
                "Kaspars Eglitis",
                "kasparseglitis",
            ),
            photo(
                "photo-1524594152303-9fd13543fe6e",
                "3ckWUnaCxzc",
                1067,
                "A dance class mid-step on a wooden floor in front of a mirrored wall",
                "Danielle Cerullo",
                "dncerullo",
            ),
        ],
        closing: photo(
            "photo-1517931524326-bdd55a541177",
            "ITDjGji__6Y",
            1067,
            "Trainers caught in the air mid-jump, a class resting by the windows behind",
            "dylan nolte",
            "dylan_nolte",
        ),
    },
    club: {
        hero: photo(
            "photo-1571902943202-507ec2618e8f",
            "20jX9b35r_M",
            1198,
            "An empty training floor by floor-to-ceiling windows, in black and white",
            "Risen Wang",
            "risennnnn",
        ),
        coaches: [
            photo(
                "photo-1571019614242-c5c5dee9f50b",
                "R0y_bEUjiOM",
                1067,
                "A coach kneels beside a man doing push-ups on handles, a hand on his back",
                "Jonathan Borba",
                "jonathanborba",
            ),
            photo(
                "photo-1758875569399-99a7d80ace43",
                "6ESp0qoio_I",
                901,
                "A coach goes through a training plan with a member, both seated on a box",
                "Vitaly Gariev",
                "silverkblack",
            ),
            photo(
                "photo-1519311965067-36d3e5f33d39",
                "nlZTjUZX2qo",
                1067,
                "Two men fist-bump on the floor beside a loaded barbell after a set",
                "Victor Freitas",
                "victorfreitas",
            ),
            photo(
                "photo-1526506118085-60ce8714f8c5",
                "sHfo3WOgGTU",
                2400,
                "A man mid pull-up, seen from behind, in black and white",
                "Edgar Chaparro",
                "echaparro",
            ),
        ],
        room: [
            photo(
                "photo-1776763255370-544f0a293bc7",
                "LHGi6WU_YGY",
                1067,
                "An indoor pool under a wooden ceiling, loungers along its side in warm light",
                "Antonio Araujo",
                "antonioaaaraujo",
            ),
            photo(
                "photo-1786799966417-bead801334e7",
                "Y8nh7e2ihmE",
                1067,
                "A towel over the bench of an empty wooden sauna",
                "Clay Banks",
                "claybanks",
            ),
            photo(
                "photo-1639906188555-935e08bbcdf0",
                "_Le3AQsFwVg",
                1600,
                "Rows of treadmills and machines under a dark wooden ceiling",
                "Syed Mohammad Ismail Quli",
                "syedmdismailquli",
            ),
            photo(
                "photo-1676302144341-10563603f99a",
                "ls2i2Mh0M4Q",
                1200,
                "A still indoor pool with tall windows onto trees at its far end",
                "Patrick Robert Doyle",
                "teapowered",
            ),
        ],
        closing: photo(
            "photo-1776763019146-c1d386b81e27",
            "JsfeReth73A",
            1067,
            "A rolled towel on a lounger beside a quiet indoor pool, windows onto a garden",
            "Antonio Araujo",
            "antonioaaaraujo",
        ),
    },
};
