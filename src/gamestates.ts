/*
 * Copyright (c) 2026 Frost Sun
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use, copy,
 * modify, merge, publish, distribute, sublicense, and/or sell copies
 * of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
 * BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
 * ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 * CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

import { listenInteraction, listenKey } from "./core/controls/keyboard";
import { playTune, SFX_INTRO, SFX_RUNNING } from "./audio/sfx";
import type { TimeStep } from "./core/time/TimeStep";
import {
    cleanup3,
    cleanup4,
    getGameState,
    setGameState,
    STATE_INTERACTION_DELAY,
    type GameStateLevelFinished,
    type GameStateLose,
    type GameStateRun,
} from "./GameState";
import { createMap, maps } from "./maps";
import { load, saveHighestLevel } from "./storage";
import { setSpeedRatio } from "./GameObject";
import {
    clearLevelControls,
    levelHandleClick,
    levelHandleMouseMove,
    type Level,
} from "./Level";
import {
    levelSelectionHandeMouseMove,
    levelSelectionHandleClick,
} from "./LevelSelection";
import { listenMouseClick, listenMouseMove } from "./core/controls/mouse";

export const setStateLoaded = (time: TimeStep): void => {
    setGameState(
        {
            type: "loaded",
            start: time.t,
        },
        listenInteraction(() => setStateIntro(time), 0, SFX_INTRO),
    );
};

export const setStateIntro = (time: TimeStep): void => {
    setGameState(
        {
            type: "intro",
            start: time.t,
        },
        listenInteraction(
            () => setStateLevelSelection(time),
            STATE_INTERACTION_DELAY,
        ),
    );
    playTune(SFX_INTRO);
};

export const setStateLevelSelection = (time: TimeStep): void => {
    const persistentState = load();
    setGameState(
        {
            type: "levels",
            start: time.t,
            highestLevel: persistentState.highestLevel,
        },
        cleanup3(
            listenKey("Escape", () => setStateIntro(time)),
            listenMouseMove(levelSelectionHandeMouseMove),
            listenMouseClick((event) => levelSelectionHandleClick(time, event)),
        ),
    );
    playTune(SFX_INTRO);
};

export const setStateRun = (
    time: TimeStep,
    mapIndex: number | undefined = undefined,
): void => {
    playTune(SFX_RUNNING);
    setSpeedRatio(1);

    const currentState = getGameState();
    let level: Level;

    if (mapIndex != null) {
        level = createMap(mapIndex);
    } else if (currentState.type !== "finished") {
        level = createMap(0);
    } else {
        level = createMap(currentState.level.number + 1);
    }

    setGameState(
        {
            type: "run",
            start: time.t,
            level,
        },
        cleanup4(
            () => clearLevelControls(level),
            listenKey("Escape", () => setStateLevelSelection(time)),
            listenMouseMove((event) => levelHandleMouseMove(level, event)),
            listenMouseClick((event) => levelHandleClick(level, event, time)),
        ),
    );
};

export const setStateLevelFinished = (
    currentState: GameStateRun,
    time: TimeStep,
): void => {
    const newState: GameStateLevelFinished = {
        type: "finished",
        start: time.t,
        level: currentState.level,
    };
    setGameState(
        newState,
        listenInteraction(() => {
            if (isLastLevel(newState)) {
                setStateWin(newState, time);
            } else {
                setStateRun(time);
            }
        }, STATE_INTERACTION_DELAY),
    );
    saveHighestLevel(currentState.level.number + 1);
};

export const setStateLose = (
    currentState: GameStateRun,
    time: TimeStep,
): void => {
    setGameState(
        {
            type: "lose",
            start: time.t,
            level: currentState.level,
        },
        listenInteraction(
            () => setStateRun(time, currentState.level.number),
            STATE_INTERACTION_DELAY,
        ),
    );
};

export const setStateWin = (
    currentState: GameStateLevelFinished,
    time: TimeStep,
): void => {
    setGameState(
        {
            type: "win",
            start: time.t,
            level: currentState.level,
        },
        listenInteraction(() => setStateIntro(time), STATE_INTERACTION_DELAY),
    );
};

export const isLastLevel = (
    state: GameStateRun | GameStateLose | GameStateLevelFinished,
): boolean => state.level.number === maps.length - 1;
