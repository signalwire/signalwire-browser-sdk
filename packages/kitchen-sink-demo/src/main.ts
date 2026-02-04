import { filter, type Subscription } from 'rxjs';
import './style.css';
// You need to create this local-sat.ts file exporting a valid Subscriber Access Token (SAT)
import {
  StaticCredentialProvider,
  SubscriberClient,
  type Call,
  type CallParticipant,
  type CallAddress,
  type Address,
  type TextMessage
} from '@signalwire/signalwire-js';

const DOM = {
  statusElement: document.querySelector<HTMLSpanElement>('#status')!,
  clientInfoElement: document.querySelector<HTMLDivElement>('#client-info')!,
  audioInputDevicesElement: document.querySelector<HTMLDivElement>('#audioInputDevices')!,
  audioOutputDevicesElement: document.querySelector<HTMLDivElement>('#audioOutputDevices')!,
  videoInputDevicesElement: document.querySelector<HTMLDivElement>('#videoInputDevices')!,
  callButton: document.querySelector<HTMLButtonElement>('#callButton')!,
  hangupButton: document.querySelector<HTMLButtonElement>('#hangupButton')!,
  toAddressInput: document.querySelector<HTMLInputElement>('#toAddress')!,
  callStateCard: document.querySelector<HTMLDivElement>('#callStateCard')!,
  participantsCard: document.querySelector<HTMLDivElement>('#participantsCard')!,
  selfControlsCard: document.querySelector<HTMLDivElement>('#selfControlsCard')!,
  callStatus: document.querySelector<HTMLParagraphElement>('#callStatus')!,
  floatingCallStatus: document.querySelector<HTMLDivElement>('#floatingCallStatus')!,
  floatingCallStatusText: document.querySelector<HTMLParagraphElement>('#floatingCallStatusText')!,
  statusIndicator: document.querySelector<HTMLDivElement>('#statusIndicator')!,
  callDirection: document.querySelector<HTMLParagraphElement>('#callDirection')!,
  callRecording: document.querySelector<HTMLParagraphElement>('#callRecording')!,
  callStreaming: document.querySelector<HTMLParagraphElement>('#callStreaming')!,
  callLocked: document.querySelector<HTMLParagraphElement>('#callLocked')!,
  callRaiseHandPriority: document.querySelector<HTMLParagraphElement>('#callRaiseHandPriority')!,
  mediaAudio: document.querySelector<HTMLParagraphElement>('#mediaAudio')!,
  mediaVideo: document.querySelector<HTMLParagraphElement>('#mediaVideo')!,
  callCapabilities: document.querySelector<HTMLDivElement>('#callCapabilities')!,
  callMeta: document.querySelector<HTMLPreElement>('#callMeta')!,
  callLayout: document.querySelector<HTMLParagraphElement>('#callLayout')!,
  callLayouts: document.querySelector<HTMLDivElement>('#callLayouts')!,
  participantsList: document.querySelector<HTMLDivElement>('#participantsList')!,
  localVideo: document.querySelector<HTMLVideoElement>('#localVideo')!,
  remoteVideo: document.querySelector<HTMLVideoElement>('#remoteVideo')!,
  participantTemplate: document.querySelector<HTMLTemplateElement>('#participantTemplate')!,
  deviceItemTemplate: document.querySelector<HTMLTemplateElement>('#deviceItemTemplate')!,
  // Self participant controls
  toggleAudioButton: document.querySelector<HTMLButtonElement>('#toggleAudioButton')!,
  toggleVideoButton: document.querySelector<HTMLButtonElement>('#toggleVideoButton')!,
  screenShareButton: document.querySelector<HTMLButtonElement>('#screenShareButton')!,
  toggleDeafButton: document.querySelector<HTMLButtonElement>('#toggleDeafButton')!,
  toggleHandRaiseButton: document.querySelector<HTMLButtonElement>('#toggleHandRaiseButton')!,
  inputVolumeSlider: document.querySelector<HTMLInputElement>('#inputVolumeSlider')!,
  inputVolumeValue: document.querySelector<HTMLSpanElement>('#inputVolumeValue')!,
  outputVolumeSlider: document.querySelector<HTMLInputElement>('#outputVolumeSlider')!,
  outputVolumeValue: document.querySelector<HTMLSpanElement>('#outputVolumeValue')!,
  inputSensitivitySlider: document.querySelector<HTMLInputElement>('#inputSensitivitySlider')!,
  inputSensitivityValue: document.querySelector<HTMLSpanElement>('#inputSensitivityValue')!,
  toggleEchoCancellationButton: document.querySelector<HTMLButtonElement>(
    '#toggleEchoCancellationButton'
  )!,
  toggleAutoGainButton: document.querySelector<HTMLButtonElement>('#toggleAutoGainButton')!,
  toggleNoiseSuppressionButton: document.querySelector<HTMLButtonElement>(
    '#toggleNoiseSuppressionButton'
  )!,
  removeSelfButton: document.querySelector<HTMLButtonElement>('#removeSelfButton')!,
  endCallButton: document.querySelector<HTMLButtonElement>('#endCallButton')!,
  // Device selection
  audioInputDeviceSelect: document.querySelector<HTMLSelectElement>('#audioInputDeviceSelect')!,
  videoInputDeviceSelect: document.querySelector<HTMLSelectElement>('#videoInputDeviceSelect')!,
  // Addresses
  addressesContainer: document.querySelector<HTMLDivElement>('#addressesContainer')!,
  loadMoreContainer: document.querySelector<HTMLDivElement>('#loadMoreContainer')!,
  loadMoreAddressesButton: document.querySelector<HTMLButtonElement>('#loadMoreAddressesButton')!,
  loadMoreText: document.querySelector<HTMLSpanElement>('#loadMoreText')!,
  loadMoreSpinner: document.querySelector<SVGElement>('#loadMoreSpinner')!,
  addressCount: document.querySelector<HTMLSpanElement>('#addressCount')!,
  addressCardTemplate: document.querySelector<HTMLTemplateElement>('#addressCardTemplate')!,
  // Incoming call modal
  incomingCallModal: document.querySelector<HTMLDivElement>('#incomingCallModal')!,
  incomingCallInitials: document.querySelector<HTMLSpanElement>('#incomingCallInitials')!,
  incomingCallName: document.querySelector<HTMLHeadingElement>('#incomingCallName')!,
  incomingCallAddress: document.querySelector<HTMLParagraphElement>('#incomingCallAddress')!,
  acceptCallButton: document.querySelector<HTMLButtonElement>('#acceptCallButton')!,
  rejectCallButton: document.querySelector<HTMLButtonElement>('#rejectCallButton')!,
  // Messages
  messagesCard: document.querySelector<HTMLDivElement>('#messagesCard')!,
  messagesContainer: document.querySelector<HTMLDivElement>('#messagesContainer')!,
  messageInput: document.querySelector<HTMLInputElement>('#messageInput')!,
  sendMessageButton: document.querySelector<HTMLButtonElement>('#sendMessageButton')!,
  // Dialpad
  dialpadCard: document.querySelector<HTMLDivElement>('#dialpadCard')!,
  dialpadInput: document.querySelector<HTMLInputElement>('#dialpadInput')!,
  dialpadDigitButtons: document.querySelectorAll<HTMLButtonElement>('.dialpad-digit')!,
  dialpadSendButton: document.querySelector<HTMLButtonElement>('#dialpadSendButton')!,
  dialpadSendText: document.querySelector<HTMLSpanElement>('#dialpadSendText')!,
  dialpadSpinner: document.querySelector<SVGElement>('#dialpadSpinner')!,
  dialpadErrorButton: document.querySelector<HTMLButtonElement>('#dialpadErrorButton')!,
  dialpadErrorMessage: document.querySelector<HTMLDivElement>('#dialpadErrorMessage')!,
  dialpadErrorText: document.querySelector<HTMLParagraphElement>('#dialpadErrorText')!,
  // Quality Metrics
  qualityMetricsCard: document.querySelector<HTMLDivElement>('#qualityMetricsCard')!,
  qualityScore: document.querySelector<HTMLParagraphElement>('#qualityScore')!,
  qualityScoreLabel: document.querySelector<HTMLParagraphElement>('#qualityScoreLabel')!,
  videoBitrate: document.querySelector<HTMLParagraphElement>('#videoBitrate')!,
  videoPacketLoss: document.querySelector<HTMLParagraphElement>('#videoPacketLoss')!,
  videoFps: document.querySelector<HTMLParagraphElement>('#videoFps')!,
  videoResolution: document.querySelector<HTMLParagraphElement>('#videoResolution')!,
  videoFreezeCount: document.querySelector<HTMLParagraphElement>('#videoFreezeCount')!,
  videoJitter: document.querySelector<HTMLParagraphElement>('#videoJitter')!,
  audioBitrate: document.querySelector<HTMLParagraphElement>('#audioBitrate')!,
  audioPacketLoss: document.querySelector<HTMLParagraphElement>('#audioPacketLoss')!,
  audioConcealmentRatio: document.querySelector<HTMLParagraphElement>('#audioConcealmentRatio')!,
  audioLevel: document.querySelector<HTMLParagraphElement>('#audioLevel')!,
  networkRtt: document.querySelector<HTMLParagraphElement>('#networkRtt')!,
  networkAvailableBitrate: document.querySelector<HTMLParagraphElement>('#networkAvailableBitrate')!
} as const;

// Initialize SubscriberClient with hard-coded parameters
//@ts-expect-error SAT_TOKEN is injected by vite config
const credentialProvider = new StaticCredentialProvider({ token: SAT_TOKEN });
const client = new SubscriberClient(credentialProvider);
//@ts-expect-error
window.client = client;

let call: Call| null = null;
// Update status
const statusElement = DOM.statusElement;
const clientInfoElement = DOM.clientInfoElement;

statusElement.textContent = 'Connecting...';

// Helper function to create boolean badge
const createBooleanBadge = (value: boolean): string => {
  return value
    ? '<span class="text-green-600 font-semibold">✓ Yes</span>'
    : '<span class="text-gray-400 font-semibold">✗ No</span>';
};

// Helper function to render device list
const renderDeviceList = (
  devices: MediaDeviceInfo[],
  container: HTMLDivElement,
  emptyMessage: string
): void => {
  container.innerHTML = '';

  if (devices.length === 0) {
    container.innerHTML = `<p class="text-gray-400">${emptyMessage}</p>`;
    return;
  }

  devices.forEach((device) => {
    const template = DOM.deviceItemTemplate.content.cloneNode(true) as DocumentFragment;
    const labelElement = template.querySelector('.device-label') as HTMLParagraphElement;
    const idElement = template.querySelector('.device-id') as HTMLParagraphElement;

    const label = device.label || 'Unknown device';
    const deviceIdShort = `ID: ${device.deviceId.substring(0, 12)}...`;

    labelElement.textContent = label;
    labelElement.title = label;

    idElement.textContent = deviceIdShort;
    idElement.title = device.deviceId;

    container.appendChild(template);
  });
};

// Subscribe to device observables
client.audioInputDevices$.subscribe((devices: MediaDeviceInfo[]) => {
  renderDeviceList(devices, DOM.audioInputDevicesElement, 'No audio input devices found');
});

client.audioOutputDevices$.subscribe((devices: MediaDeviceInfo[]) => {
  renderDeviceList(devices, DOM.audioOutputDevicesElement, 'No audio output devices found');
});

client.videoInputDevices$.subscribe((devices: MediaDeviceInfo[]) => {
  renderDeviceList(devices, DOM.videoInputDevicesElement, 'No video input devices found');
});

// Helper function to get initials from name (returns phone emoji for phone numbers)
const getInitials = (name: string): string => {
  // If name starts with "+", it's likely a phone number
  if (name.startsWith('+')) {
    return '📞';
  }
  return name
    .split(' ')
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()
    .substring(0, 2);
};

// Helper function to get type icon/color based on address type
const getTypeColor = (type: string): string => {
  switch (type) {
    case 'room':
      return 'from-purple-500 to-pink-600';
    case 'app':
      return 'from-green-500 to-teal-600';
    case 'call':
      return 'from-blue-500 to-indigo-600';
    default:
      return 'from-gray-500 to-gray-600';
  }
};

// Helper function to render an address card
const renderAddressCard = (address: Address, onClick: () => void): HTMLElement => {
  const template = DOM.addressCardTemplate.content.cloneNode(true) as DocumentFragment;
  const card = template.querySelector('.address-card') as HTMLDivElement;
  const initialsElement = template.querySelector('.address-initials') as HTMLSpanElement;
  const avatarElement = template.querySelector('.address-avatar') as HTMLDivElement;
  const nameElement = template.querySelector('.address-name') as HTMLParagraphElement;
  const typeElement = template.querySelector('.address-type') as HTMLParagraphElement;

  const displayName = address.displayName || 'Unknown';
  initialsElement.textContent = getInitials(displayName);
  nameElement.textContent = displayName;
  nameElement.title = displayName;
  typeElement.textContent = address.type || 'unknown';

  // Set avatar color based on type
  const colorClass = getTypeColor(address.type);
  avatarElement.className = `address-avatar w-12 h-12 rounded-full bg-gradient-to-br ${colorClass} flex items-center justify-center text-white font-bold text-lg overflow-hidden`;

  // Add preview image if available
  if (address.previewUrl) {
    const img = document.createElement('img');
    img.src = address.previewUrl;
    img.alt = displayName;
    img.className = 'w-full h-full object-cover';
    avatarElement.innerHTML = '';
    avatarElement.appendChild(img);
  }

  card.addEventListener('click', onClick);
  card.dataset.addressId = address.id;

  return card;
};

// Function to initiate call to an address
const callAddress = async (address: Address) => {
  const channel = address.defaultChannel;
  if (!channel) {
    alert(`No callable channel found for ${address.displayName}`);
    return;
  }

  try {
    // Use the appropriate channel based on address type
    call = await client.dial(channel, {
      video: address.type === 'room',
      audio: true
    });

    console.log('Call initiated to address:', address.displayName, call);
    if (call) {
      // Update the input field to show what we're calling
      DOM.toAddressInput.value = channel;
      subscribeToCallObservables(call);
    }
  } catch (error) {
    console.error('Error calling address:', error);
    alert('Error calling address: ' + (error as Error).message);
  }
};

// Subscribe to directory addresses when connected
const subscribeToDirectory = () => {
  const directory = client.directory;
  let currentAddressCount = 0;

  // Subscribe to addresses list
  directory.addresses$.subscribe((addresses: Address[]) => {
    DOM.addressesContainer.innerHTML = '';
    currentAddressCount = addresses.length;

    if (addresses.length === 0) {
      DOM.addressesContainer.innerHTML =
        '<p class="text-gray-400 col-span-full">No addresses found in directory</p>';
      DOM.addressCount.textContent = '';
      return;
    }

    addresses.forEach((address) => {
      const card = renderAddressCard(address, () => callAddress(address));
      DOM.addressesContainer.appendChild(card);
    });

    // Update address count display
    DOM.addressCount.textContent = `Showing ${addresses.length} address${addresses.length !== 1 ? 'es' : ''}`;
  });

  // Subscribe to hasMore state
  directory.hasMore$.subscribe((hasMore: boolean) => {
    if (hasMore) {
      DOM.loadMoreAddressesButton.classList.remove('hidden');
      DOM.addressCount.textContent = `Showing ${currentAddressCount} address${currentAddressCount !== 1 ? 'es' : ''} (more available)`;
    } else {
      DOM.loadMoreAddressesButton.classList.add('hidden');
      if (currentAddressCount > 0) {
        DOM.addressCount.textContent = `Showing all ${currentAddressCount} address${currentAddressCount !== 1 ? 'es' : ''}`;
      }
    }
  });

  // Subscribe to loading state
  directory.loading$.subscribe((loading: boolean) => {
    DOM.loadMoreAddressesButton.disabled = loading;
    if (loading) {
      DOM.loadMoreText.textContent = 'Loading...';
      DOM.loadMoreSpinner.classList.remove('hidden');
    } else {
      DOM.loadMoreText.textContent = 'Load More';
      DOM.loadMoreSpinner.classList.add('hidden');
    }
  });

  // Load more button click handler
  DOM.loadMoreAddressesButton.onclick = () => {
    directory.loadMore();
  };

  // Trigger initial load
  directory.loadMore();
};

// Helper function to check if screen share is active
const isScreenShareActive = (call: Call): boolean => {
  return call.self?.screenShareStatus === 'started';
};

// Helper function to setup the dialpad
const setupDialpad = (call: Call) => {
  // Clear the input field
  DOM.dialpadInput.value = '';

  // Hide any error message
  DOM.dialpadErrorMessage.classList.add('hidden');

  // Setup digit button click handlers
  DOM.dialpadDigitButtons.forEach((button) => {
    button.onclick = async () => {
      const digit = button.dataset.digit;
      if (digit) {
        // Append digit to input
        DOM.dialpadInput.value += digit;

        // Send the single digit immediately
        try {
          showDialpadSpinner(true);
          await call.sendDigits(digit);
          hideDialpadError();
        } catch (error) {
          showDialpadError('Error sending digit: ' + (error as Error).message);
        } finally {
          showDialpadSpinner(false);
        }
      }
    };
  });

  // Setup SEND button click handler
  DOM.dialpadSendButton.onclick = async () => {
    const digits = DOM.dialpadInput.value.trim();
    if (!digits) {
      showDialpadError('Please enter digits to send');
      return;
    }

    try {
      showDialpadSpinner(true);
      await call.sendDigits(digits);
      hideDialpadError();
      // Clear the input after successful send
      DOM.dialpadInput.value = '';
    } catch (error) {
      showDialpadError('Error sending digits: ' + (error as Error).message);
    } finally {
      showDialpadSpinner(false);
    }
  };

  // Setup ERROR button click handler (sends null to trigger error)
  DOM.dialpadErrorButton.onclick = async () => {
    try {
      showDialpadSpinner(true);
      // @ts-ignore Intentionally sending null to test runtime error handling
      await call.sendDigits(null);
      hideDialpadError();
    } catch (error) {
      showDialpadError('Error: Invalid DTMF input - ' + (error as Error).message);
    } finally {
      showDialpadSpinner(false);
    }
  };
};

// Helper functions for dialpad UI state
const showDialpadSpinner = (show: boolean) => {
  if (show) {
    DOM.dialpadSpinner.classList.remove('hidden');
    DOM.dialpadSendText.textContent = 'Sending...';
    DOM.dialpadSendButton.disabled = true;
    DOM.dialpadErrorButton.disabled = true;
  } else {
    DOM.dialpadSpinner.classList.add('hidden');
    DOM.dialpadSendText.textContent = 'SEND';
    DOM.dialpadSendButton.disabled = false;
    DOM.dialpadErrorButton.disabled = false;
  }
};

const showDialpadError = (message: string) => {
  DOM.dialpadErrorText.textContent = message;
  DOM.dialpadErrorMessage.classList.remove('hidden');
};

const hideDialpadError = () => {
  DOM.dialpadErrorMessage.classList.add('hidden');
  DOM.dialpadErrorText.textContent = '';
};

// Helper function to render a message in the messages container
const renderMessage = (message: TextMessage<Address>, container: HTMLDivElement) => {
  const messageElement = document.createElement('div');
  messageElement.className = 'p-2 bg-gray-50 rounded-lg';
  messageElement.id = `message-${message.id}`;

  const textElement = document.createElement('p');
  textElement.className = 'text-sm text-gray-800 break-words';
  textElement.textContent = message.text;

  const metaElement = document.createElement('p');
  metaElement.className = 'text-xs text-gray-500 mt-1';
  metaElement.textContent = 'Loading sender...';

  // Subscribe to the fromAddress$ to get the sender's display name
  message.fromAddress$.subscribe((address) => {
    if (address) {
      metaElement.textContent = address.displayName || 'Unknown';
    }
  });

  messageElement.appendChild(textElement);
  messageElement.appendChild(metaElement);
  container.appendChild(messageElement);

  // Scroll to bottom
  container.scrollTop = container.scrollHeight;
};

// Track current call address for messaging
let currentCallAddress: CallAddress | null = null;
let messagesSubscription: Subscription | null = null;

// Helper function to format bitrate
const formatBitrate = (bps: number): string => {
  if (bps === 0) return '-';
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(2)} Mbps`;
  if (bps >= 1_000) return `${(bps / 1_000).toFixed(0)} kbps`;
  return `${bps.toFixed(0)} bps`;
};

// Helper function to format percentage
const formatPercent = (ratio: number): string => {
  if (ratio === 0) return '0%';
  return `${(ratio * 100).toFixed(2)}%`;
};

// Helper function to get quality label from score
const getQualityLabel = (score: number): string => {
  if (score === 0) return 'Not available';
  if (score >= 4) return 'Excellent';
  if (score >= 3) return 'Good';
  if (score >= 2) return 'Fair';
  return 'Poor';
};

// Helper function to subscribe to call observables
const subscribeToCallObservables = (call: Call) => {
  // Show call state cards
  DOM.callStateCard.classList.remove('hidden');
  DOM.participantsCard.classList.remove('hidden');
  DOM.selfControlsCard.classList.remove('hidden');
  DOM.floatingCallStatus.classList.remove('hidden');
  DOM.messagesCard.classList.remove('hidden');
  DOM.dialpadCard.classList.remove('hidden');

  // Setup dialpad functionality
  setupDialpad(call);
  DOM.qualityMetricsCard.classList.remove('hidden');

  // Enable hangup button
  DOM.hangupButton.disabled = false;
  DOM.hangupButton.onclick = async () => {
    try {
      await call.hangup();
      // Hide cards after hangup
      DOM.callStateCard.classList.add('hidden');
      DOM.participantsCard.classList.add('hidden');
      DOM.selfControlsCard.classList.add('hidden');
      DOM.floatingCallStatus.classList.add('hidden');
      DOM.messagesCard.classList.add('hidden');
      DOM.dialpadCard.classList.add('hidden');
      DOM.qualityMetricsCard.classList.add('hidden');
      DOM.hangupButton.disabled = true;
      // Cleanup messages subscription
      if (messagesSubscription) {
        messagesSubscription.unsubscribe();
        messagesSubscription = null;
      }
      currentCallAddress = null;
      DOM.messagesContainer.innerHTML =
        '<p class="text-gray-400 text-center text-sm">No messages yet</p>';
    } catch (error) {
      console.error('Error hanging up:', error);
    }
  };

  // Subscribe to quality metrics
  call.quality.score$.subscribe((score) => {
    DOM.qualityScore.textContent = score > 0 ? score.toFixed(1) : '-';
    DOM.qualityScoreLabel.textContent = getQualityLabel(score);
  });

  // Video metrics
  call.quality.video.inboundBitrate$.subscribe((bitrate) => {
    DOM.videoBitrate.textContent = formatBitrate(bitrate);
  });
  call.quality.video.packetLoss$.subscribe((loss) => {
    DOM.videoPacketLoss.textContent = formatPercent(loss);
  });
  call.quality.video.fps$.subscribe((fps) => {
    DOM.videoFps.textContent = fps > 0 ? fps.toFixed(0) : '-';
  });
  call.quality.video.resolution$.subscribe((resolution) => {
    DOM.videoResolution.textContent = resolution || '-';
  });
  call.quality.video.freezeCount$.subscribe((count) => {
    DOM.videoFreezeCount.textContent = count.toString();
  });
  call.quality.video.jitter$.subscribe((jitter) => {
    DOM.videoJitter.textContent = jitter > 0 ? `${jitter.toFixed(1)} ms` : '-';
  });

  // Audio metrics
  call.quality.audio.inboundBitrate$.subscribe((bitrate) => {
    DOM.audioBitrate.textContent = formatBitrate(bitrate);
  });
  call.quality.audio.packetLoss$.subscribe((loss) => {
    DOM.audioPacketLoss.textContent = formatPercent(loss);
  });
  call.quality.audio.concealmentRatio$.subscribe((ratio) => {
    DOM.audioConcealmentRatio.textContent = formatPercent(ratio);
  });
  call.quality.audio.audioLevel$.subscribe((level) => {
    DOM.audioLevel.textContent = level > 0 ? `${(level * 100).toFixed(0)}%` : '-';
  });

  // Network metrics
  call.quality.network.rtt$.subscribe((rtt) => {
    DOM.networkRtt.textContent = rtt > 0 ? `${rtt.toFixed(0)} ms` : '-';
  });
  call.quality.network.availableBitrate$.subscribe((bitrate) => {
    DOM.networkAvailableBitrate.textContent = formatBitrate(bitrate);
  });

  // Helper function to update screen share button
  const updateScreenShareButton = () => {
    const isSharing = isScreenShareActive(call);
    DOM.screenShareButton.textContent = isSharing ? 'Stop Screen Share' : 'Start Screen Share';
    DOM.screenShareButton.className = isSharing
      ? 'px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed'
      : 'px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed';
  };

  // Enable screen share button
  DOM.screenShareButton.disabled = false;
  DOM.screenShareButton.onclick = async () => {
    try {
      if (isScreenShareActive(call)) {
        await call.self?.stopScreenShare();
      } else {
        await call.self?.startScreenShare();
      }
      // Update button state after the API resolves
      updateScreenShareButton();
    } catch (error) {
      console.error('Error toggling screen share:', error);
      alert('Error toggling screen share: ' + (error as Error).message);
    }
  };

  // Subscribe to self participant and setup controls when available
  call.self$.subscribe((self) => {
    if (!self) return;

    // Toggle Audio Input
    const updateAudioButton = () => {
      const isMuted = self.audioMuted;
      const textSpan = DOM.toggleAudioButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = isMuted ? 'Unmute Audio' : 'Mute Audio';
      }
      DOM.toggleAudioButton.className = isMuted
        ? 'px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleAudioButton.onclick = async () => {
      try {
        await self.toggleMute();
        updateAudioButton();
      } catch (error) {
        console.error('Error toggling audio:', error);
        alert('Error toggling audio: ' + (error as Error).message);
      }
    };

    // Subscribe to audio muted state for reactive updates
    self.audioMuted$.subscribe(() => {
      updateAudioButton();
    });

    // Toggle Video Input
    const updateVideoButton = () => {
      const isMuted = self.videoMuted;
      const textSpan = DOM.toggleVideoButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = isMuted ? 'Start Video' : 'Stop Video';
      }
      DOM.toggleVideoButton.className = isMuted
        ? 'px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleVideoButton.onclick = async () => {
      try {
        await self.toggleMuteVideo();
        updateVideoButton();
      } catch (error) {
        console.error('Error toggling video:', error);
        alert('Error toggling video: ' + (error as Error).message);
      }
    };

    // Subscribe to video muted state for reactive updates
    self.videoMuted$.subscribe(() => {
      updateVideoButton();
    });

    // Toggle Deaf
    const updateDeafButton = () => {
      const isDeaf = self.deaf;
      const textSpan = DOM.toggleDeafButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = isDeaf ? 'Undeaf' : 'Deaf';
      }
      DOM.toggleDeafButton.className = isDeaf
        ? 'px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleDeafButton.onclick = async () => {
      try {
        await self.toggleDeaf();
        updateDeafButton();
      } catch (error) {
        console.error('Error toggling deaf:', error);
        alert('Error toggling deaf: ' + (error as Error).message);
      }
    };

    // Subscribe to deaf state for reactive updates
    self.deaf$.subscribe(() => {
      updateDeafButton();
    });

    // Toggle Hand Raise
    const updateHandRaiseButton = () => {
      const isRaised = self.handraised;
      const textSpan = DOM.toggleHandRaiseButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = isRaised ? 'Lower Hand' : 'Raise Hand';
      }
      DOM.toggleHandRaiseButton.className = isRaised
        ? 'px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleHandRaiseButton.onclick = async () => {
      try {
        await self.toggleHandraise();
        updateHandRaiseButton();
      } catch (error) {
        console.error('Error toggling hand raise:', error);
        alert('Error toggling hand raise: ' + (error as Error).message);
      }
    };

    // Subscribe to handraised state for reactive updates
    self.handraised$.subscribe(() => {
      updateHandRaiseButton();
    });

    // Input Volume Control
    DOM.inputVolumeSlider.oninput = () => {
      DOM.inputVolumeValue.textContent = DOM.inputVolumeSlider.value;
    };

    DOM.inputVolumeSlider.onchange = async () => {
      try {
        const value = parseInt(DOM.inputVolumeSlider.value, 10);
        await self.setAudioInputVolume(value);
      } catch (error) {
        console.error('Error setting input volume:', error);
        alert('Error setting input volume: ' + (error as Error).message);
      }
    };

    // Output Volume Control
    DOM.outputVolumeSlider.oninput = () => {
      DOM.outputVolumeValue.textContent = DOM.outputVolumeSlider.value;
    };

    DOM.outputVolumeSlider.onchange = async () => {
      try {
        const value = parseInt(DOM.outputVolumeSlider.value, 10);
        await self.setAudioOutputVolume(value);
      } catch (error) {
        console.error('Error setting output volume:', error);
        alert('Error setting output volume: ' + (error as Error).message);
      }
    };

    // Input Sensitivity Control
    DOM.inputSensitivitySlider.oninput = () => {
      DOM.inputSensitivityValue.textContent = DOM.inputSensitivitySlider.value;
    };

    DOM.inputSensitivitySlider.onchange = async () => {
      try {
        const value = parseInt(DOM.inputSensitivitySlider.value, 10);
        await self.setAudioInputSensitivity(value);
      } catch (error) {
        console.error('Error setting input sensitivity:', error);
        alert('Error setting input sensitivity: ' + (error as Error).message);
      }
    };

    // Subscribe to volume observables to update UI
    self.inputVolume$.subscribe((volume) => {
      if (volume !== undefined) {
        DOM.inputVolumeSlider.value = volume.toString();
        DOM.inputVolumeValue.textContent = volume.toString();
      }
    });

    self.outputVolume$.subscribe((volume) => {
      if (volume !== undefined) {
        DOM.outputVolumeSlider.value = volume.toString();
        DOM.outputVolumeValue.textContent = volume.toString();
      }
    });

    self.inputSensitivity$.subscribe((sensitivity) => {
      if (sensitivity !== undefined) {
        DOM.inputSensitivitySlider.value = sensitivity.toString();
        DOM.inputSensitivityValue.textContent = sensitivity.toString();
      }
    });

    // Toggle Echo Cancellation
    const updateEchoCancellationButton = () => {
      const isEnabled = self.echoCancellation;
      const textSpan = DOM.toggleEchoCancellationButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = `Echo Cancel: ${isEnabled ? 'ON' : 'OFF'}`;
      }
      DOM.toggleEchoCancellationButton.className = isEnabled
        ? 'px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleEchoCancellationButton.onclick = async () => {
      try {
        await self.toggleEchoCancellation();
        updateEchoCancellationButton();
      } catch (error) {
        console.error('Error toggling echo cancellation:', error);
        alert('Error toggling echo cancellation: ' + (error as Error).message);
      }
    };

    // Subscribe to echo cancellation state for reactive updates
    self.echoCancellation$.subscribe(() => {
      updateEchoCancellationButton();
    });

    // Toggle Auto Gain
    const updateAutoGainButton = () => {
      const isEnabled = self.autoGain;
      const textSpan = DOM.toggleAutoGainButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = `Auto Gain: ${isEnabled ? 'ON' : 'OFF'}`;
      }
      DOM.toggleAutoGainButton.className = isEnabled
        ? 'px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleAutoGainButton.onclick = async () => {
      try {
        await self.toggleAudioInputAutoGain();
        updateAutoGainButton();
      } catch (error) {
        console.error('Error toggling auto gain:', error);
        alert('Error toggling auto gain: ' + (error as Error).message);
      }
    };

    // Subscribe to auto gain state for reactive updates
    self.autoGain$.subscribe(() => {
      updateAutoGainButton();
    });

    // Toggle Noise Suppression
    const updateNoiseSuppressionButton = () => {
      const isEnabled = self.noiseSuppression;
      const textSpan = DOM.toggleNoiseSuppressionButton.querySelector('span:last-child');
      if (textSpan) {
        textSpan.textContent = `Noise Supp.: ${isEnabled ? 'ON' : 'OFF'}`;
      }
      DOM.toggleNoiseSuppressionButton.className = isEnabled
        ? 'px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
        : 'px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2';
    };

    DOM.toggleNoiseSuppressionButton.onclick = async () => {
      try {
        await self.toggleNoiseSuppression();
        updateNoiseSuppressionButton();
      } catch (error) {
        console.error('Error toggling noise suppression:', error);
        alert('Error toggling noise suppression: ' + (error as Error).message);
      }
    };

    // Subscribe to noise suppression state for reactive updates
    self.noiseSuppression$.subscribe(() => {
      updateNoiseSuppressionButton();
    });

    // Remove Self Button
    DOM.removeSelfButton.onclick = async () => {
      if (confirm('Are you sure you want to remove yourself from the call?')) {
        try {
          await self.remove();
        } catch (error) {
          console.error('Error removing self:', error);
          alert('Error removing self: ' + (error as Error).message);
        }
      }
    };

    // End Call Button
    DOM.endCallButton.onclick = async () => {
      if (confirm('Are you sure you want to end the call for everyone?')) {
        try {
          await self.end();
        } catch (error) {
          console.error('Error ending call:', error);
          alert('Error ending call: ' + (error as Error).message);
        }
      }
    };

    // Device Selection - Audio Input
    let currentAudioDevices: MediaDeviceInfo[] = [];
    client.audioInputDevices$.subscribe((devices) => {
      currentAudioDevices = devices;
      const currentValue = DOM.audioInputDeviceSelect.value;
      DOM.audioInputDeviceSelect.innerHTML = '<option value="">Select audio input...</option>';
      devices.forEach((device) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `Audio Input ${device.deviceId.substring(0, 8)}`;
        DOM.audioInputDeviceSelect.appendChild(option);
      });
      // Restore selection if still available
      if (currentValue && devices.some((d) => d.deviceId === currentValue)) {
        DOM.audioInputDeviceSelect.value = currentValue;
      }
    });

    DOM.audioInputDeviceSelect.onchange = async () => {
      const deviceId = DOM.audioInputDeviceSelect.value;
      if (!deviceId) return;
      const device = currentAudioDevices.find((d) => d.deviceId === deviceId);
      if (device) {
        try {
          await self.selectAudioInputDevice(device);
          console.log('Audio input device changed to:', device.label);
        } catch (error) {
          console.error('Error selecting audio input device:', error);
          alert('Error selecting audio input device: ' + (error as Error).message);
        }
      }
    };

    // Device Selection - Video Input
    let currentVideoDevices: MediaDeviceInfo[] = [];
    client.videoInputDevices$.subscribe((devices) => {
      currentVideoDevices = devices;
      const currentValue = DOM.videoInputDeviceSelect.value;
      DOM.videoInputDeviceSelect.innerHTML = '<option value="">Select video input...</option>';
      devices.forEach((device) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `Video Input ${device.deviceId.substring(0, 8)}`;
        DOM.videoInputDeviceSelect.appendChild(option);
      });
      // Restore selection if still available
      if (currentValue && devices.some((d) => d.deviceId === currentValue)) {
        DOM.videoInputDeviceSelect.value = currentValue;
      }
    });

    DOM.videoInputDeviceSelect.onchange = async () => {
      const deviceId = DOM.videoInputDeviceSelect.value;
      if (!deviceId) return;
      const device = currentVideoDevices.find((d) => d.deviceId === deviceId);
      if (device) {
        try {
          await self.selectVideoInputDevice(device);
          console.log('Video input device changed to:', device.label);
        } catch (error) {
          console.error('Error selecting video input device:', error);
          alert('Error selecting video input device: ' + (error as Error).message);
        }
      }
    };

    // Initialize button states
    updateAudioButton();
    updateVideoButton();
    updateDeafButton();
    updateHandRaiseButton();
    updateEchoCancellationButton();
    updateAutoGainButton();
    updateNoiseSuppressionButton();
  });

  // Subscribe to call status
  call.status$.subscribe((status) => {
    const statusColor =
      status === 'connected'
        ? 'text-green-600'
        : status === 'destroyed'
          ? 'text-red-600'
          : 'text-yellow-600';
    const indicatorColor =
      status === 'connected'
        ? 'bg-green-500'
        : status === 'destroyed'
          ? 'bg-red-500'
          : 'bg-yellow-500';

    // Update original call status
    DOM.callStatus.textContent = status.toUpperCase();
    DOM.callStatus.className = `text-lg font-semibold ${statusColor}`;

    // Update floating call status
    DOM.floatingCallStatusText.textContent = status.toUpperCase();
    DOM.floatingCallStatusText.className = `text-lg font-semibold ${statusColor}`;
    DOM.statusIndicator.className = `w-3 h-3 rounded-full ${indicatorColor} ${status === 'connected' ? '' : 'animate-pulse'}`;
  });

  // Display call direction
  DOM.callDirection.textContent = call.direction.toUpperCase();

  // Subscribe to recording state
  call.recording$.subscribe((recording) => {
    DOM.callRecording.innerHTML = createBooleanBadge(recording);
  });

  // Subscribe to streaming state
  call.streaming$.subscribe((streaming) => {
    DOM.callStreaming.innerHTML = createBooleanBadge(streaming);
  });

  // Subscribe to locked state
  call.locked$.subscribe((locked) => {
    DOM.callLocked.innerHTML = createBooleanBadge(locked);
  });

  // Subscribe to raise hand priority state
  call.raiseHandPriority$.subscribe((raiseHandPriority) => {
    DOM.callRaiseHandPriority.innerHTML = createBooleanBadge(raiseHandPriority);
  });

  // Subscribe to media directions
  call.mediaDirections$.subscribe((directions) => {
    DOM.mediaAudio.textContent = directions.audio.toUpperCase();
    DOM.mediaVideo.textContent = directions.video.toUpperCase();
  });

  // Subscribe to capabilities
  call.capabilities$.subscribe((capabilities) => {
    DOM.callCapabilities.innerHTML =
      capabilities.length > 0
        ? capabilities
            .map(
              (cap) =>
                `<span class="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">${cap}</span>`
            )
            .join('')
        : '<span class="text-gray-400">No capabilities</span>';
  });

  // Subscribe to meta data
  call.meta$.subscribe((meta) => {
    DOM.callMeta.textContent =
      Object.keys(meta).length > 0 ? JSON.stringify(meta, null, 2) : 'No meta data';
  });

  // Subscribe to layout
  call.layout$.subscribe((layout) => {
    DOM.callLayout.textContent = layout || 'No layout set';
  });

  // Subscribe to available layouts
  call.layouts$.subscribe((layouts) => {
    DOM.callLayouts.innerHTML =
      layouts.length > 0
        ? layouts
            .map(
              (layout) =>
                `<span class="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm font-medium">${layout}</span>`
            )
            .join('')
        : '<span class="text-gray-400">No layouts available</span>';
  });

  // Subscribe to participants
  const participantsMap = new Map<string, HTMLDivElement>();

  call.participants$.subscribe((participants) => {
    console.log('Participants updated:', participants);

    // Update screen share button state
    updateScreenShareButton();

    // Remove participants that are no longer in the list
    participantsMap.forEach((element, id) => {
      if (!participants.find((p) => p.id === id)) {
        element.remove();
        participantsMap.delete(id);
      }
    });

    // Update or add participants
    participants.forEach((participant) => {
      let participantElement = participantsMap.get(participant.id);

      if (!participantElement) {
        participantElement = document.createElement('div');
        participantElement.className = 'border border-gray-200 rounded-lg p-4';
        participantElement.id = `participant-${participant.id}`;
        DOM.participantsList.appendChild(participantElement);
        participantsMap.set(participant.id, participantElement);

        // Subscribe to participant observables
        subscribeToParticipantObservables(participant, participantElement);
      }
    });

    // Show empty state if no participants
    if (participants.length === 0) {
      DOM.participantsList.innerHTML =
        '<p class="text-gray-400 text-center py-4">No participants yet</p>';
    }
  });

  // Subscribe to self participant
  call.self$.subscribe((self) => {
    console.log('Self participant updated:', self);
  });

  // Handle local and remote video streams
  call.localStream$.subscribe((stream) => {
    if (stream) {
      DOM.localVideo.srcObject = stream;
    }
  });

  call.localStream$.subscribe((stream) => {
    if (stream) {
      DOM.localVideo.srcObject = stream;
    }
  });

  call.remoteStream$.subscribe((stream) => {
    if (stream) {
      DOM.remoteVideo.srcObject = stream;
    }
  });

  // Subscribe to call's address for text messages
  currentCallAddress = call.address;
  console.log('Call address available:', currentCallAddress.displayName);

  // Setup send message handler
  const sendMessage = async () => {
    const text = DOM.messageInput.value.trim();
    if (!text || !currentCallAddress) return;

    try {
      await currentCallAddress.sendText(text);
      DOM.messageInput.value = '';
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message: ' + (error as Error).message);
    }
  };

  DOM.sendMessageButton.onclick = sendMessage;
  DOM.messageInput.onkeydown = (e) => {
    if (e.key === 'Enter') {
      sendMessage();
    }
  };

  // Subscribe to textMessages$ observable
  currentCallAddress.textMessages$.subscribe((textMessagesCollection) => {
    if (!textMessagesCollection) {
      console.log('No text messages collection available');
      return;
    }

    console.log('Text messages collection available');

    // Clear existing messages
    DOM.messagesContainer.innerHTML = '';

    // Subscribe to the values$ observable for real-time updates
    messagesSubscription = textMessagesCollection.values$.subscribe((messages: TextMessage[]) => {
      console.log('Messages updated:', messages.length);

      // Clear and re-render all messages
      DOM.messagesContainer.innerHTML = '';

      if (messages.length === 0) {
        DOM.messagesContainer.innerHTML =
          '<p class="text-gray-400 text-center text-sm">No messages yet</p>';
        return;
      }

      messages.forEach((message: TextMessage) => {
        renderMessage(message, DOM.messagesContainer);
      });
    });

    // Subscribe to hasMore$ to implement infinite scroll
    textMessagesCollection.hasMore$.subscribe((hasMore: boolean) => {
      if (hasMore) {
        // Add scroll listener for infinite scroll
        DOM.messagesContainer.onscroll = () => {
          // Load more when scrolled near the top (for older messages)
          if (DOM.messagesContainer.scrollTop < 50) {
            textMessagesCollection.loadMore();
          }
        };
      } else {
        DOM.messagesContainer.onscroll = null;
      }
    });
  });
};

// Helper function to subscribe to participant observables
const subscribeToParticipantObservables = (participant: CallParticipant, element: HTMLDivElement) => {
  const updateParticipantUI = () => {
    const isSelf = false; // Self participant is handled separately via call.self$

    // Clone the template content
    const template = DOM.participantTemplate.content.cloneNode(true) as DocumentFragment;

    // Update the template with participant-specific classes/IDs
    const nameElement = template.querySelector('.participant-name') as HTMLElement;
    const typeElement = template.querySelector('.participant-type') as HTMLElement;
    const selfBadge = template.querySelector('.participant-self-badge') as HTMLElement;
    const talkingElement = template.querySelector('.participant-talking') as HTMLElement;
    const handraisedElement = template.querySelector('.participant-handraised') as HTMLElement;
    const audioElement = template.querySelector('.participant-audio') as HTMLElement;
    const videoElement = template.querySelector('.participant-video') as HTMLElement;
    const visibleElement = template.querySelector('.participant-visible') as HTMLElement;
    const deafElement = template.querySelector('.participant-deaf') as HTMLElement;
    const positionElement = template.querySelector('.participant-position') as HTMLElement;
    const layerElement = template.querySelector('.participant-layer') as HTMLElement;
    const zindexElement = template.querySelector('.participant-zindex') as HTMLElement;
    const xElement = template.querySelector('.participant-x') as HTMLElement;
    const yElement = template.querySelector('.participant-y') as HTMLElement;
    const sizeElement = template.querySelector('.participant-size') as HTMLElement;
    const heightElement = template.querySelector('.participant-height') as HTMLElement;
    const widthElement = template.querySelector('.participant-width') as HTMLElement;
    const playingElement = template.querySelector('.participant-playing') as HTMLElement;
    const reservationElement = template.querySelector('.participant-reservation') as HTMLElement;
    const positionVisibleElement = template.querySelector(
      '.participant-position-visible'
    ) as HTMLElement;

    // Set IDs for easier access later
    nameElement.id = `${participant.id}-name`;
    typeElement.id = `${participant.id}-type`;
    talkingElement.id = `${participant.id}-talking`;
    handraisedElement.id = `${participant.id}-handraised`;
    audioElement.id = `${participant.id}-audio`;
    videoElement.id = `${participant.id}-video`;
    visibleElement.id = `${participant.id}-visible`;
    deafElement.id = `${participant.id}-deaf`;
    positionElement.id = `${participant.id}-position`;
    layerElement.id = `${participant.id}-layer`;
    zindexElement.id = `${participant.id}-zindex`;
    xElement.id = `${participant.id}-x`;
    yElement.id = `${participant.id}-y`;
    sizeElement.id = `${participant.id}-size`;
    heightElement.id = `${participant.id}-height`;
    widthElement.id = `${participant.id}-width`;
    playingElement.id = `${participant.id}-playing`;
    reservationElement.id = `${participant.id}-reservation`;
    positionVisibleElement.id = `${participant.id}-position-visible`;

    // Show self badge if this is the current user
    if (isSelf) {
      selfBadge.classList.remove('hidden');
    }

    // Clear element and append template
    element.innerHTML = '';
    element.appendChild(template);
  };

  updateParticipantUI();

  // Subscribe to name
  participant.name$.subscribe((name) => {
    const nameElement = document.getElementById(`${participant.id}-name`);
    if (nameElement) nameElement.textContent = name ?? 'Unknown';
  });

  // Subscribe to type
  participant.type$.subscribe((type) => {
    const typeElement = document.getElementById(`${participant.id}-type`);
    if (typeElement) typeElement.textContent = `Type: ${type || 'Unknown'}`;
  });

  // Subscribe to audio muted
  participant.audioMuted$.subscribe((muted) => {
    const audioElement = document.getElementById(`${participant.id}-audio`);
    if (audioElement) {
      audioElement.innerHTML = muted
        ? '<span class="text-red-600">Muted</span>'
        : '<span class="text-green-600">Active</span>';
    }
  });

  // Subscribe to video muted
  participant.videoMuted$.subscribe((muted) => {
    const videoElement = document.getElementById(`${participant.id}-video`);
    if (videoElement) {
      videoElement.innerHTML = muted
        ? '<span class="text-red-600">Off</span>'
        : '<span class="text-green-600">On</span>';
    }
  });

  // Subscribe to visible
  participant.visible$.subscribe((visible) => {
    const visibleElement = document.getElementById(`${participant.id}-visible`);
    if (visibleElement) {
      visibleElement.innerHTML = visible
        ? '<span class="text-green-600">Yes</span>'
        : '<span class="text-gray-400">No</span>';
    }
  });

  // Subscribe to deaf
  participant.deaf$.subscribe((deaf) => {
    const deafElement = document.getElementById(`${participant.id}-deaf`);
    if (deafElement) {
      deafElement.innerHTML = deaf
        ? '<span class="text-red-600">Yes</span>'
        : '<span class="text-green-600">No</span>';
    }
  });

  // Subscribe to hand raised
  participant.handraised$.subscribe((handraised) => {
    const handraisedElement = document.getElementById(`${participant.id}-handraised`);
    if (handraisedElement) {
      if (handraised) {
        handraisedElement.classList.remove('hidden');
      } else {
        handraisedElement.classList.add('hidden');
      }
    }
  });

  // Subscribe to talking
  participant.isTalking$.subscribe((isTalking) => {
    const talkingElement = document.getElementById(`${participant.id}-talking`);
    if (talkingElement) {
      if (isTalking) {
        talkingElement.classList.remove('hidden');
      } else {
        talkingElement.classList.add('hidden');
      }
    }
  });

  // Subscribe to position information (from participant's internal state)
  // Note: We're accessing the _state$ observable to get position data
  participant.position$.subscribe((position) => {
    if (position) {
      const positionElement = document.getElementById(`${participant.id}-position`);
      const layerElement = document.getElementById(`${participant.id}-layer`);
      const zindexElement = document.getElementById(`${participant.id}-zindex`);
      const xElement = document.getElementById(`${participant.id}-x`);
      const yElement = document.getElementById(`${participant.id}-y`);
      const sizeElement = document.getElementById(`${participant.id}-size`);
      const positionVisibleElement = document.getElementById(`${participant.id}-position-visible`);
      const heightElement = document.getElementById(`${participant.id}-height`);
      const widthElement = document.getElementById(`${participant.id}-width`);
      const playingElement = document.getElementById(`${participant.id}-playing`);
      const reservationElement = document.getElementById(`${participant.id}-reservation`);

      if (positionElement) {
        positionElement.textContent = position.position || 'N/A';
      }
      if (layerElement) {
        layerElement.textContent = position.layer_index?.toString() || 'N/A';
      }
      if (zindexElement) {
        zindexElement.textContent = position.z_index?.toString() || 'N/A';
      }
      if (xElement) {
        xElement.textContent = position.x?.toString() || 'N/A';
      }
      if (yElement) {
        yElement.textContent = position.y?.toString() || 'N/A';
      }
      if (sizeElement) {
        sizeElement.textContent =
          position.width && position.height ? `${position.width}×${position.height}` : 'N/A';
      }
      if (heightElement) {
        heightElement.textContent = position.height?.toString() || 'N/A';
      }
      if (widthElement) {
        widthElement.textContent = position.width?.toString() || 'N/A';
      }
      if (playingElement) {
        playingElement.textContent = position.playing_file ? 'Yes' : 'No';
      }
      if (reservationElement) {
        reservationElement.textContent = position.reservation || 'N/A';
      }
      if (positionVisibleElement) {
        positionVisibleElement.innerHTML = position.visible
          ? '<span class="text-green-600">Yes</span>'
          : '<span class="text-gray-400">No</span>';
      }
    }
  });
};

// Track current ringing call for the modal
let currentRingingCall: Call | null = null;

// Helper function to show incoming call modal
const showIncomingCallModal = (incomingCall: Call) => {
  currentRingingCall = incomingCall;

  // Get caller info from the call's address
  const callerName = 'Unknown Caller'; // incomingCall.address?.displayName || 'Unknown Caller';
  const callerAddress = 'Unknown'; // incomingCall.destinationURI || incomingCall.address?.id || 'Unknown';

  // Update modal content
  DOM.incomingCallInitials.textContent = getInitials(callerName);
  DOM.incomingCallName.textContent = callerName;
  DOM.incomingCallAddress.textContent = callerAddress;

  // Show modal with flex display
  DOM.incomingCallModal.classList.remove('hidden');
  DOM.incomingCallModal.classList.add('flex');

  console.log('Showing incoming call modal for:', callerName, callerAddress);
};

// Helper function to hide incoming call modal
const hideIncomingCallModal = () => {
  DOM.incomingCallModal.classList.add('hidden');
  DOM.incomingCallModal.classList.remove('flex');
  currentRingingCall = null;
};

// Subscribe to incoming calls and show modal for ringing calls
const subscribeToIncomingCalls = () => {
  // Subscribe to incoming calls list
  client.session.incomingCalls$.subscribe((incomingCalls: Call[]) => {
    console.log('Incoming calls updated:', incomingCalls);

    // Find calls that are ringing
    const ringingCalls = incomingCalls.filter((c) => c.status === 'ringing');

    if (ringingCalls.length > 0 && !currentRingingCall) {
      // Show modal for the first ringing call
      const ringingCall = ringingCalls[0];
      showIncomingCallModal(ringingCall);

      // Subscribe to this call's status to hide modal when no longer ringing
      ringingCall.status$.pipe(filter((status) => status !== 'ringing')).subscribe(() => {
        if (currentRingingCall?.id === ringingCall.id) {
          hideIncomingCallModal();
        }
      });
    } else if (ringingCalls.length === 0 && currentRingingCall) {
      // No more ringing calls, hide modal
      hideIncomingCallModal();
    }
  });

  // Accept button handler
  DOM.acceptCallButton.onclick = () => {
    if (currentRingingCall) {
      console.log('Accepting incoming call:', currentRingingCall.id);
      currentRingingCall.answer();

      // Set this as the active call and subscribe to its observables
      call = currentRingingCall;
      subscribeToCallObservables(call);

      hideIncomingCallModal();
    }
  };

  // Reject button handler
  DOM.rejectCallButton.onclick = () => {
    if (currentRingingCall) {
      console.log('Rejecting incoming call:', currentRingingCall.id);
      currentRingingCall.reject();
      hideIncomingCallModal();
    }
  };
};

// Subscribe to connection state
client.isConnected$.subscribe((isConnected: boolean) => {
  if (isConnected) {
    statusElement.textContent = 'Connected';
    statusElement.className = 'font-semibold text-green-600';

    // Display subscriber info if available
    if (client.subscriber) {
      clientInfoElement.innerHTML = `
        <p><strong>Subscriber ID:</strong> ${client.subscriber.id || 'Loading...'}</p>
        <p><strong>Email:</strong> ${client.subscriber.email || 'Loading...'}</p>
      `;
    }

    // Subscribe to directory addresses
    subscribeToDirectory();

    // Subscribe to incoming calls
    subscribeToIncomingCalls();

    const callButton = DOM.callButton;
    callButton.disabled = false;
    callButton.onclick = async () => {
      console.log('Call button clicked');
      const toAddress = DOM.toAddressInput.value.trim();
      if (toAddress !== '') {
        try {
          call = await client.dial(toAddress);
          console.log('Call initiated:', call);
          if (call) {
            subscribeToCallObservables(call);
          }
        } catch (error) {
          console.error('Error making call:', error);
          alert('Error making call: ' + (error as Error).message);
        }
      } else {
        alert('Please enter a valid address to call.');
        return;
      }
    };
  } else {
    statusElement.textContent = 'Disconnected';
    statusElement.className = 'font-semibold text-red-600';
  }
});

// Handle connection errors
client.subscriber.fetched$.subscribe({
  next: (fetched: boolean) => {
    console.log('Subscriber fetched:', fetched);
  },
  error: (error: Error) => {
    console.error('Error fetching subscriber:', error);
    statusElement.textContent = 'Error: ' + error.message;
    statusElement.className = 'font-semibold text-red-600';
  }
});

// Log the client instance for debugging
console.log('SubscriberClient instance:', client);
