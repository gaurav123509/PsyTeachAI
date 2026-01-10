const video = document.getElementById("video");
let stream;
let micOn = true;
let camOn = true;

navigator.mediaDevices.getUserMedia({ video: true, audio: true })
.then(s => {
  stream = s;
  video.srcObject = stream;
});

document.getElementById("micBtn").onclick = () => {
  micOn = !micOn;
  stream.getAudioTracks()[0].enabled = micOn;
};

document.getElementById("camBtn").onclick = () => {
  camOn = !camOn;
  stream.getVideoTracks()[0].enabled = camOn;
};