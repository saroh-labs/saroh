import localFont from "next/font/local";

/*
 * The five gym looks' own heading faces, for the name a visitor types
 * (merchant drawings wear the merchant's look). Not preloaded: a look's face
 * matters only once a name is typed.
 */
const archivo = localFont({
    src: "../../../site-blocks/fonts/archivowide/Archivo-wdth-wght-latin.woff2",
    weight: "100 900",
    declarations: [{ prop: "font-stretch", value: "62% 125%" }],
    variable: "--gy-archivo",
    preload: false,
});
const bricolage = localFont({
    src: "../../../site-blocks/fonts/bricolagegrotesque/BricolageGrotesque-wdth-wght-latin.woff2",
    weight: "200 800",
    declarations: [{ prop: "font-stretch", value: "75% 100%" }],
    variable: "--gy-bricolage",
    preload: false,
});
const fraunces = localFont({
    src: "../../../site-blocks/fonts/fraunces/Fraunces-wght-latin.woff2",
    weight: "400 700",
    variable: "--gy-fraunces",
    preload: false,
});
const instrument = localFont({
    src: "../../../site-blocks/fonts/instrumentserif/InstrumentSerif-latin.woff2",
    weight: "400",
    variable: "--gy-instrument",
    preload: false,
});

export const LOOK_FONTS = `${archivo.variable} ${bricolage.variable} ${fraunces.variable} ${instrument.variable}`;
