import {
    requestPhoneSignInCode,
    requestSignInCode,
    saveSignInName,
    verifyPhoneSignInCode,
    verifySignInCode,
} from "./actions";

/** Signing in on a site, with the name asked once after it (DEC-294). */
export const SIGN_IN_API = {
    requestCode: requestSignInCode,
    verifyCode: verifySignInCode,
    requestPhoneCode: requestPhoneSignInCode,
    verifyPhoneCode: verifyPhoneSignInCode,
    updateName: saveSignInName,
};
