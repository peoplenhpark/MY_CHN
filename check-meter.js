// Convert each 20 ms window to one level on the audio thread. Output is silent.
class LevelReader extends AudioWorkletProcessor {
  constructor(){
    super();this.used=0;this.sum=0;this.size=Math.round(sampleRate*.02);
  }
  process(inputs){
    const data=inputs[0]?.[0];
    if(data)for(let i=0;i<data.length;i++){
      this.sum+=data[i]*data[i];
      if(++this.used===this.size){
        this.port.postMessage([(currentFrame+i-this.size/2)*1000/sampleRate,
          Math.max(-96,Math.round(10*Math.log10(this.sum/this.size+1e-12)))]);
        this.sum=0;this.used=0;
      }
    }
    return true;
  }
}
registerProcessor('level-reader',LevelReader);