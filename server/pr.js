import React, { useContext, useEffect, useState } from "react";

import io from 'socket.io-client';
import cookies from 'js-cookie'

const socketContext=createContext();

export const useSocket=()=>{
    const context=useContext(socketContext);
    if(!context){
        throw new Error('Websocket can be used in socket provider')
    }
    return context;

}


export const SocketProvider=({children})=>{
    const [socket,setSocket]=useSocket(null);
    const [isConnectes,setIsconnected]=useState(false)

    useEffect(()=>{
        const token=Cookies.get('token')||localStorage.getItem('token');
        const user=JSON.parse(localStorage.setItem('users')||sessionStorage.getItem('user'||'{}'))
       if(!token||!user._id) return; 
    





       const socketInstance=io('http://localhost:300',
        auth:{
            token,
            userId:user._id,
            userType:user.role||'user'

        },
        transports:['websocket'],
        reconnection:true,
        reconnectionAttempts:5,
        reconnectionDely:1000,
       ) }

       socketInstance.on('connect',()=?{
        console.log('Socket connected',socketInstance.id)setIsconnected(false);
       })
       socketInstance.on('disconnect',()=>{
        console.log('Spcket fisconnected');
        setIsconnected(false);
       })
        socketInstance.on('connect_error', (error) => {
      console.log('Socket connection error:', error.message);
      setIsConnected(false);
    });
        setSocket(socketInstance);

) return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

}