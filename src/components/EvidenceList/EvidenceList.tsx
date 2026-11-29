import {StyleSheet, View} from "react-native";
import {Text} from "@/components/Text/Text";
import type {EvidencedClaim} from "@/models/job";
import {theme} from "@/theme/colors";
import {FONT_FAMILY} from "@/theme/fonts";
import {SPACING} from "@/theme/spacing";

type EvidenceListProps = {
    claims: readonly EvidencedClaim[];
    /** Accent for the quote rule; red for dealbreakers, amber for gaps. */
    color: string;
};

/**
 * Each claim with the posting's own words under it, so the user can check
 * the AI against the page instead of taking its word.
 */
export const EvidenceList = ({claims, color}: EvidenceListProps) => {
    const {text} = theme();
    return (
        <View style={styles.list}>
            {claims.map((claim) => (
                <View key={claim.text} style={styles.item}>
                    <Text style={[styles.claim, {color: text}]}>
                        {claim.text}
                    </Text>
                    {claim.quote ? (
                        <Text
                            accessibilityLabel={`The posting says: ${claim.quote}`}
                            style={[
                                styles.quote,
                                {borderLeftColor: color, color: `${text}bb`},
                            ]}
                        >
                            “{claim.quote}”
                        </Text>
                    ) : null}
                </View>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    list: {
        gap: SPACING[3],
        marginBottom: SPACING[2],
    },
    item: {
        gap: SPACING[1],
    },
    claim: {
        fontSize: 15,
        fontFamily: FONT_FAMILY.LATO_BOLD,
    },
    quote: {
        fontSize: 14,
        lineHeight: 20,
        fontStyle: "italic",
        fontFamily: FONT_FAMILY.LATO_REGULAR,
        borderLeftWidth: 3,
        paddingLeft: SPACING[2],
    },
});
