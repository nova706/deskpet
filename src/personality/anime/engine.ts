import { buildAnimeExpressionFromPose } from "./expressions";
import { defaultAnimeExpressionState } from "./state";

export const animeExpressionRuntime = {
  createInitialState: defaultAnimeExpressionState,
  resolve: buildAnimeExpressionFromPose,
};
