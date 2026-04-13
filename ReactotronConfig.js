import Reactotron from 'reactotron-react-native';

const reactotron = Reactotron
  .configure({
    name: 'LexiMentor',
    host: '10.0.2.2',   // emulator → host PC (change to your PC IP for physical device)
  })
  .useReactNative({
    networking: {
      // ignore noisy internal requests
      ignoreUrls: /\/logs$|hmr|symbolicate|metro/,
    },
  })
  .connect();

export default reactotron;
