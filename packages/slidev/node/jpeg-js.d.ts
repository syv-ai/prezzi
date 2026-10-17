declare module 'jpeg-js' {
  function decode(data: Buffer, options: {
    useTArray?: boolean
    tolerantDecoding?: boolean
    maxResolutionInMP?: number
    maxMemoryUsageInMB?: number
  }): { width: number, height: number, data: Uint8Array }
  export default { decode }
}
