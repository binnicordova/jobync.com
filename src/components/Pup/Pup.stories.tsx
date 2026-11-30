import type {Meta, StoryObj} from "@storybook/react";
import {Text, View} from "react-native";
import type {Pose} from "@/companion/domain/pose";
import {PUP_NAME} from "@/companion/domain/tuning";
import {SPACING} from "@/theme/spacing";
import {Pup} from "./Pup";

const meta = {
    title: "Pup",
    component: Pup,
    decorators: [
        (Story) => (
            <View
                style={{
                    padding: SPACING[4],
                    alignItems: "center",
                    justifyContent: "center",
                    flex: 1,
                }}
            >
                <Story />
            </View>
        ),
    ],
    args: {pose: "rest", label: `${PUP_NAME} is resting.`, size: 112},
} satisfies Meta<typeof Pup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Resting: Story = {};
export const SniffingTheTrail: Story = {args: {pose: "sniff-trail"}};
export const SniffingTheAir: Story = {args: {pose: "sniff-air"}};
export const Pointing: Story = {args: {pose: "point"}};
export const Begging: Story = {args: {pose: "beg"}};
export const Baying: Story = {args: {pose: "bay"}};
export const Panting: Story = {args: {pose: "rest", panting: true}};
export const Growling: Story = {args: {pose: "growl"}};
export const Fetching: Story = {args: {pose: "fetch"}};
export const Asleep: Story = {args: {pose: "sleep"}};
export const AtNight: Story = {args: {pose: "rest", night: true}};

const ALL: Pose[] = [
    "rest",
    "sniff-air",
    "sniff-trail",
    "point",
    "walk-past",
    "growl",
    "beg",
    "bay",
    "wag",
    "fetch",
    "shake",
    "sleep",
];

/** Every pose at 32 points: he must still read as a bloodhound. */
export const SilhouetteSheet: Story = {
    render: () => (
        <View style={{flexDirection: "row", flexWrap: "wrap", gap: SPACING[3]}}>
            {ALL.map((pose) => (
                <View key={pose} style={{alignItems: "center"}}>
                    <Pup pose={pose} label={pose} size={32} still />
                    <Text style={{fontSize: 11}}>{pose}</Text>
                </View>
            ))}
        </View>
    ),
};
