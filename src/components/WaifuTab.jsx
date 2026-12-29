import { useState, useEffect, useRef } from "react";
import { safeStorage } from "../utils/chromePolyfill";
import { resizeImage } from "../utils/images";
import { waifus } from "../constants";

function saveWaifu(id) {
  /*
    whenever user changes their waifu selection, this will be called
    it will log which waifu they changed it to
    it also updates the local storage
  */
  safeStorage.set({ waifupic: id }, function () {
    console.log('Image selection saved:', id);
  });
}

function WaifuTab() {
  const [activeWaifu, setActiveWaifu] = useState(null);
  // User-added waifus: [{ id: "custom-<timestamp>", icon: <data URL> }]
  const [customWaifus, setCustomWaifus] = useState([]);
  const fileInput = useRef(null);

  useEffect(() => {
    // Load the saved waifu and any user-added waifus when the component mounts
    safeStorage.get(['waifupic', 'customWaifus'], function (result) {
      if (result.waifupic !== undefined && result.waifupic !== null) {
        setActiveWaifu(result.waifupic);
      }
      setCustomWaifus(result.customWaifus || []);
    });
  }, []);

  const selectWaifu = (id) => {
    setActiveWaifu(id);
    saveWaifu(id);
  };

  const saveCustomWaifus = (next) => {
    setCustomWaifus(next);
    safeStorage.set({ customWaifus: next }, function () {
      const err = typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.lastError;
      if (err) alert(`Couldn't save: ${err.message}. Try removing some photos.`);
    });
  };

  const handleUpload = async (event) => {
    const file = event.target.files[0];
    event.target.value = ""; // allow picking the same file again later
    if (!file) return;
    try {
      const icon = await resizeImage(file);
      const id = `custom-${Date.now()}`;
      saveCustomWaifus([...customWaifus, { id, icon }]);
      selectWaifu(id); // new waifu becomes the active one
    } catch (e) {
      alert(e.message);
    }
  };

  const removeWaifu = (event, id) => {
    event.stopPropagation(); // don't also select it
    saveCustomWaifus(customWaifus.filter((w) => w.id !== id));
    if (activeWaifu === id) {
      setActiveWaifu(null);
      safeStorage.set({ waifupic: null });
    }
  };

  const allWaifus = [...waifus, ...customWaifus.map((w) => ({ ...w, custom: true }))];

  return (
    <ul className="flex flex-wrap justify-center">
      {allWaifus.map((waifu) => (
        <li
          key={waifu.id}
          onClick={() => selectWaifu(waifu.id)}
          className={`relative group cursor-pointer m-2 p-1 ${activeWaifu === waifu.id ? 'selected-waifu' : ''
            }`}
        >
          <img
            src={waifu.icon}
            alt={`waifu-${waifu.id}`}
            className={`w-24 h-24 rounded-full object-cover border-2 border-gray-300 m-2 transition-transform duration-300 ease-in-out shadow-md ${activeWaifu === waifu.id ? 'selected-waifu-img' : ''
              }`}
          />
          {waifu.custom && (
            <button
              onClick={(e) => removeWaifu(e, waifu.id)}
              title="Remove this waifu"
              className="absolute top-2 right-2 w-6 h-6 rounded-full bg-red-500 text-white text-sm leading-none opacity-0 group-hover:opacity-100 transition-opacity"
            >
              ×
            </button>
          )}
        </li>
      ))}
      <li className="m-2 p-1">
        <button
          onClick={() => fileInput.current.click()}
          title="Add your own waifu"
          className="w-24 h-24 m-2 rounded-full border-2 border-dashed border-pink-300 bg-white/60 text-pink-500 flex flex-col items-center justify-center hover:bg-pink-50 transition-colors"
        >
          <span className="text-3xl leading-none">+</span>
          <span className="text-xs font-semibold">Add waifu</span>
        </button>
        <input ref={fileInput} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
      </li>
    </ul>
  );
}

export default WaifuTab;
