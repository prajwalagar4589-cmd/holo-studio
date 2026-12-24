# Chest-camera framing check

## Purpose

The first wearable prototype uses a camera clipped to a shirt button placket or collar and aimed toward the display. Its position moves with the user's torso, so camera angle and hand placement need a quick on-device check before gesture use.

## Implemented guidance

- During active hand tracking, the UI reports whether no hand is visible, one/two hands are comfortably framed, hands are close to an image edge, or hands appear too small/distant.
- The check uses only the normalized hand landmarks already produced by the local MediaPipe tracker. It does not capture extra frames, record video, or send data elsewhere.
- It is advisory only. It does not alter gesture commands, estimate physical distance, calibrate camera intrinsics, or guarantee reliable recognition.
- The user should clip the camera securely, aim slightly downward toward the space between chest and display, then move hands into the central image area. Avoid obstructing the lens with shirt fabric.

## Physical setup validation still required

Test with the actual shirt, clip position, camera and laptop. Check seated and standing posture, normal room lighting, both hands at comfortable low-chest height, and natural torso movement. Adjust the mount if hands repeatedly leave the frame. The status is not a substitute for real-device testing.


## Disconnect recovery

If the selected camera's video track ends unexpectedly (for example, a USB camera is unplugged), the tracker stops and the workspace leaves Active state. The UI clears the preview/gesture preview and instructs the user to reconnect and manually reactivate. It does not silently switch to the laptop's built-in camera, because that could change the chest-camera viewpoint without the user noticing.

Physical unplug/reconnect validation in Chrome and Edge is still required.
