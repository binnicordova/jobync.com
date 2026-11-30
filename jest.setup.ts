// The keyboard library is native; its own mock stands in under Jest.
jest.mock("react-native-keyboard-controller", () =>
    require("react-native-keyboard-controller/jest")
);
